import test from "node:test";
import assert from "node:assert/strict";
import { PENDING_SUBMISSIONS_HASH } from "../api/submit.js";
import {
  DISMISSED_SUBMISSIONS_HASH,
  authorizeCurator,
  decideCuration,
  listCuration,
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
  };
  return async (_url, init) => {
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
      "kept.com": JSON.stringify({ ...sample, id: "sub_kept1234", normalizedUrl: "kept.com", host: "kept.com", name: "Kept", status: "approved", votes: 1, submittedAt: "2026-12-06T12:00:00.000Z" }),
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
