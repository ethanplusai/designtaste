import test from "node:test";
import assert from "node:assert/strict";
import { handleSubmission, PENDING_SUBMISSIONS_HASH } from "../api/submit.js";
import {
  DECISIONS_HASH,
  DISMISSED_SUBMISSIONS_HASH,
  authorizeCurator,
  decideCuration,
  listCuration,
  queueRemovalCommands,
} from "../api/curation.js";

const TOKEN = "test-curator-token-0123456789abcdef";
const env = {
  DESIGN_TASTE_CURATOR_TOKEN: TOKEN,
  KV_REST_API_URL: "https://redis.example",
  KV_REST_API_TOKEN: "redis-token",
};

function memoryRedis(seed = {}) {
  const hashes = {
    [PENDING_SUBMISSIONS_HASH]: new Map(Object.entries(seed.pending || {})),
    [DISMISSED_SUBMISSIONS_HASH]: new Map(Object.entries(seed.dismissed || {})),
    [DECISIONS_HASH]: new Map(Object.entries(seed.decisions || {})),
  };
  const fetchImpl = async (_url, init) => {
    const commands = JSON.parse(init.body);
    const results = commands.map(([op, key, field, value]) => {
      const hash = hashes[key] || new Map();
      hashes[key] = hash;
      if (op === "HGETALL") {
        const flat = [];
        for (const [k, v] of hash) flat.push(k, v);
        return { result: flat };
      }
      if (op === "HGET") return { result: hash.get(field) ?? null };
      if (op === "HLEN") return { result: hash.size };
      if (op === "HSET") {
        hash.set(field, value);
        return { result: 1 };
      }
      if (op === "HDEL") {
        const removed = hash.delete(field) ? 1 : 0;
        return { result: removed };
      }
      throw new Error(`unexpected ${op}`);
    });
    return { ok: true, json: async () => results };
  };
  fetchImpl.hashes = hashes;
  return fetchImpl;
}

const sample = {
  id: "sub_abc12345",
  url: "https://example.com/",
  normalizedUrl: "example.com",
  host: "example.com",
  name: "Example",
  category: "Product",
  note: "A quiet homepage.",
  votes: 2,
  submittedAt: "2026-12-07T12:00:00.000Z",
};

test("curator auth requires the full bearer token", () => {
  assert.equal(authorizeCurator(`Bearer ${TOKEN}`, env), true);
  assert.equal(authorizeCurator("Bearer nope", env), false);
  assert.equal(authorizeCurator("", env), false);
  assert.equal(authorizeCurator(`Bearer ${TOKEN}`, { DESIGN_TASTE_CURATOR_TOKEN: "short" }), false);
});

test("the inbox lists pending sites and hides ones already kept", async () => {
  const fetchImpl = memoryRedis({
    pending: {
      "example.com": JSON.stringify(sample),
      "kept.com": JSON.stringify({ ...sample, id: "sub_kept1234", normalizedUrl: "kept.com", host: "kept.com", name: "Kept", votes: 1, submittedAt: "2026-12-06T12:00:00.000Z" }),
    },
    decisions: {
      "kept.com": JSON.stringify({ id: "sub_kept1234", status: "approved", decidedAt: "2026-12-06T18:00:00.000Z" }),
    },
  });
  const pending = await listCuration("pending", { env, fetchImpl });
  assert.equal(pending.status, 200);
  assert.deepEqual(pending.body.submissions.map((s) => s.id), ["sub_abc12345"]);
  const approved = await listCuration("approved", { env, fetchImpl });
  assert.equal(approved.body.submissions[0].name, "Kept");
  assert.equal(approved.body.submissions[0].status, "approved");
});

test("approve keeps a submission in the queue and dismiss removes it", async () => {
  const fetchImpl = memoryRedis({ pending: { "example.com": JSON.stringify(sample) } });
  const approved = await decideCuration(sample.id, "approve", { env, fetchImpl });
  assert.equal(approved.body.submission.status, "approved");
  const stillThere = await listCuration("approved", { env, fetchImpl });
  assert.equal(stillThere.body.submissions.length, 1);

  const dismissed = await decideCuration(sample.id, "dismiss", { env, fetchImpl });
  assert.equal(dismissed.body.submission.status, "dismissed");
  const pending = await listCuration("pending", { env, fetchImpl });
  const kept = await listCuration("approved", { env, fetchImpl });
  const archive = await listCuration("dismissed", { env, fetchImpl });
  assert.equal(pending.body.submissions.length, 0);
  assert.equal(kept.body.submissions.length, 0);
  assert.equal(archive.body.submissions[0].id, sample.id);

  const reopened = await decideCuration(sample.id, "reopen", { env, fetchImpl });
  assert.equal(reopened.body.submission.status, "pending");
  const back = await listCuration("pending", { env, fetchImpl });
  assert.equal(back.body.submissions[0].note, "A quiet homepage.");
});

test("an anonymous resubmit cannot clear a keep", async () => {
  const fetchImpl = memoryRedis({
    pending: {
      "vote-keep-check.example": JSON.stringify({
        ...sample,
        id: "sub_vote1234",
        url: "https://vote-keep-check.example/",
        normalizedUrl: "vote-keep-check.example",
        host: "vote-keep-check.example",
        name: "Vote Keep",
      }),
    },
  });
  const approved = await decideCuration("sub_vote1234", "approve", { env, fetchImpl });
  assert.equal(approved.status, 200);

  const voted = await handleSubmission(
    { url: "https://vote-keep-check.example/" },
    { token: "", env, fetchImpl, skipRateLimit: true },
  );
  assert.equal(voted.status, 200);
  assert.equal(voted.body.duplicate, true);
  assert.equal(voted.body.votes, 3);

  const kept = await listCuration("approved", { env, fetchImpl });
  const pending = await listCuration("pending", { env, fetchImpl });
  assert.deepEqual(kept.body.submissions.map((item) => item.id), ["sub_vote1234"]);
  assert.equal(pending.body.submissions.length, 0);

  const record = JSON.parse(fetchImpl.hashes[PENDING_SUBMISSIONS_HASH].get("vote-keep-check.example"));
  delete record.status;
  delete record.decidedAt;
  fetchImpl.hashes[PENDING_SUBMISSIONS_HASH].set("vote-keep-check.example", JSON.stringify(record));
  const stillKept = await listCuration("approved", { env, fetchImpl });
  assert.equal(stillKept.body.submissions[0].id, "sub_vote1234");
});

test("a cli dismissal cannot approve a later resubmit", async () => {
  const key = "cli-dismiss-check.example";
  const fetchImpl = memoryRedis({
    pending: {
      [key]: JSON.stringify({
        ...sample,
        id: "sub_clid1234",
        url: `https://${key}/`,
        normalizedUrl: key,
        host: key,
        name: "CLI Dismiss",
      }),
    },
  });
  assert.equal((await decideCuration("sub_clid1234", "approve", { env, fetchImpl })).status, 200);

  // The old CLI deleted only the submission and left the keep behind.
  await fetchImpl("https://redis.example/pipeline", {
    method: "POST",
    body: JSON.stringify([["HDEL", PENDING_SUBMISSIONS_HASH, key]]),
  });
  fetchImpl.hashes[PENDING_SUBMISSIONS_HASH].set(
    key,
    JSON.stringify({
      ...sample,
      id: "sub_fresh123",
      url: `https://${key}/`,
      normalizedUrl: key,
      host: key,
      name: "CLI Dismiss",
    }),
  );
  assert.equal((await listCuration("approved", { env, fetchImpl })).body.submissions.length, 0);
  assert.equal((await listCuration("pending", { env, fetchImpl })).body.submissions[0].id, "sub_fresh123");

  fetchImpl.hashes[PENDING_SUBMISSIONS_HASH].delete(key);
  const created = await handleSubmission(
    { url: `https://${key}/` },
    { token: "", env, fetchImpl, skipRateLimit: true },
  );
  assert.equal(created.status, 201);
  assert.equal(fetchImpl.hashes[DECISIONS_HASH].has(key), false);
  assert.equal((await listCuration("approved", { env, fetchImpl })).body.submissions.length, 0);
  assert.equal((await listCuration("pending", { env, fetchImpl })).body.submissions[0].id, created.body.submissionId);

  await fetchImpl("https://redis.example/pipeline", {
    method: "POST",
    body: JSON.stringify(queueRemovalCommands(key)),
  });
  assert.equal(fetchImpl.hashes[DECISIONS_HASH].has(key), false);
  assert.equal(fetchImpl.hashes[PENDING_SUBMISSIONS_HASH].has(key), false);
});

test("unknown ids and a missing store fail closed", async () => {
  const missing = await decideCuration("sub_missing1", "dismiss", {
    env,
    fetchImpl: memoryRedis(),
  });
  assert.equal(missing.status, 404);
  const bad = await decideCuration("not-an-id", "dismiss", { env, fetchImpl: memoryRedis() });
  assert.equal(bad.status, 400);
  const offline = await listCuration("pending", { env: { DESIGN_TASTE_CURATOR_TOKEN: TOKEN }, fetchImpl: memoryRedis() });
  assert.equal(offline.status, 503);
});
