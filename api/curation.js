import { timingSafeEqual } from "node:crypto";
import { DECISIONS_HASH, PENDING_SUBMISSIONS_HASH } from "./submit.js";

export const DISMISSED_SUBMISSIONS_HASH = "designtaste:submissions:dismissed";
export { DECISIONS_HASH };

// Drop the queue row and the keep. The CLI and the API both use this.
export function queueRemovalCommands(normalizedUrl) {
  return [
    ["HDEL", DECISIONS_HASH, normalizedUrl],
    ["HDEL", PENDING_SUBMISSIONS_HASH, normalizedUrl],
  ];
}
const TOKEN_ENV = "DESIGN_TASTE_CURATOR_TOKEN";

function redisConfig(env) {
  const url = (env.KV_REST_API_URL || env.UPSTASH_REDIS_REST_URL || "").replace(/\/+$/, "");
  const token = env.KV_REST_API_TOKEN || env.UPSTASH_REDIS_REST_TOKEN || "";
  if (!url || !token) return null;
  return { url, token };
}

async function redisPipeline(commands, redis, fetchImpl) {
  const res = await fetchImpl(`${redis.url}/pipeline`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${redis.token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(commands),
  });
  if (!res?.ok) throw new Error(`Redis error (${res?.status || "network"})`);
  const data = await res.json();
  if (!Array.isArray(data)) throw new Error("Invalid Redis response");
  return data.map((entry) => {
    if (entry?.error) throw new Error(entry.error);
    return entry?.result;
  });
}

function pairs(raw) {
  const items = [];
  if (Array.isArray(raw)) {
    for (let i = 0; i < raw.length; i += 2) {
      items.push([String(raw[i]), raw[i + 1]]);
    }
  } else if (raw && typeof raw === "object") {
    for (const [field, value] of Object.entries(raw)) items.push([field, value]);
  }
  return items;
}

function parseRecord(field, value) {
  try {
    const parsed = JSON.parse(value);
    if (!parsed || typeof parsed !== "object") return null;
    return { ...parsed, normalizedUrl: parsed.normalizedUrl || field };
  } catch {
    return null;
  }
}

export function publicSubmission(record, status) {
  return {
    id: String(record.id || ""),
    name: String(record.name || record.host || "Untitled"),
    url: String(record.url || ""),
    host: String(record.host || ""),
    category: String(record.category || "Uncategorized"),
    note: String(record.note || ""),
    votes: Number(record.votes) || 1,
    submittedAt: String(record.submittedAt || ""),
    status,
  };
}

function sortItems(items) {
  return items.sort(
    (a, b) =>
      b.votes - a.votes || String(b.submittedAt).localeCompare(String(a.submittedAt)),
  );
}

export function authorizeCurator(authorization, env = process.env) {
  const token = String(env[TOKEN_ENV] || "");
  if (token.length < 24) return false;
  const expected = Buffer.from(`Bearer ${token}`);
  const actual = Buffer.from(String(authorization || ""));
  if (expected.length !== actual.length) return false;
  return timingSafeEqual(expected, actual);
}

async function readHash(redis, key, fetchImpl) {
  const [raw] = await redisPipeline([["HGETALL", key]], redis, fetchImpl);
  return pairs(raw)
    .map(([field, value]) => parseRecord(field, value))
    .filter(Boolean);
}

async function decisionFields(redis, fetchImpl) {
  const [raw] = await redisPipeline([["HGETALL", DECISIONS_HASH]], redis, fetchImpl);
  const kept = new Map();
  for (const [field, value] of pairs(raw)) {
    const decision = parseRecord(field, value);
    if (decision?.status === "approved" && decision.id) kept.set(field, String(decision.id));
  }
  return kept;
}

function isKept(row, kept) {
  return kept.get(row.normalizedUrl) === String(row.id || "");
}

export async function listCuration(status, { env = process.env, fetchImpl = fetch } = {}) {
  const redis = redisConfig(env);
  if (!redis) {
    return { status: 503, body: { ok: false, message: "Curation store is not configured." } };
  }
  const wanted = ["pending", "approved", "dismissed"].includes(status) ? status : "pending";
  if (wanted === "dismissed") {
    const rows = await readHash(redis, DISMISSED_SUBMISSIONS_HASH, fetchImpl);
    return {
      status: 200,
      body: { ok: true, status: wanted, submissions: sortItems(rows.map((row) => publicSubmission(row, "dismissed"))) },
    };
  }
  const [rows, kept] = await Promise.all([
    readHash(redis, PENDING_SUBMISSIONS_HASH, fetchImpl),
    decisionFields(redis, fetchImpl),
  ]);
  const filtered = rows.filter((row) => (wanted === "approved" ? isKept(row, kept) : !isKept(row, kept)));
  return {
    status: 200,
    body: {
      ok: true,
      status: wanted,
      submissions: sortItems(filtered.map((row) => publicSubmission(row, wanted))),
    },
  };
}

async function findPending(redis, id, fetchImpl) {
  const [raw] = await redisPipeline([["HGETALL", PENDING_SUBMISSIONS_HASH]], redis, fetchImpl);
  for (const [field, value] of pairs(raw)) {
    const record = parseRecord(field, value);
    if (record?.id === id) return { field, record };
  }
  return null;
}

export async function decideCuration(id, action, { env = process.env, fetchImpl = fetch } = {}) {
  const redis = redisConfig(env);
  if (!redis) {
    return { status: 503, body: { ok: false, message: "Curation store is not configured." } };
  }
  if (!/^sub_[A-Za-z0-9_-]{6,32}$/.test(String(id || ""))) {
    return { status: 400, body: { ok: false, message: "Unknown submission." } };
  }
  if (!["approve", "dismiss", "reopen"].includes(action)) {
    return { status: 400, body: { ok: false, message: "Choose approve, dismiss, or reopen." } };
  }

  if (action === "reopen") {
    const [raw] = await redisPipeline([["HGET", DISMISSED_SUBMISSIONS_HASH, id]], redis, fetchImpl);
    if (typeof raw === "string" && raw) {
      const record = parseRecord(id, raw);
      if (!record?.normalizedUrl) {
        return { status: 404, body: { ok: false, message: "Submission not found." } };
      }
      delete record.status;
      delete record.decidedAt;
      await redisPipeline(
        [
          ["HSET", PENDING_SUBMISSIONS_HASH, record.normalizedUrl, JSON.stringify(record)],
          ["HDEL", DISMISSED_SUBMISSIONS_HASH, id],
          ["HDEL", DECISIONS_HASH, record.normalizedUrl],
        ],
        redis,
        fetchImpl,
      );
      return { status: 200, body: { ok: true, submission: publicSubmission(record, "pending") } };
    }
    const pending = await findPending(redis, id, fetchImpl);
    if (!pending) return { status: 404, body: { ok: false, message: "Submission not found." } };
    await redisPipeline([["HDEL", DECISIONS_HASH, pending.field]], redis, fetchImpl);
    return { status: 200, body: { ok: true, submission: publicSubmission(pending.record, "pending") } };
  }

  const pending = await findPending(redis, id, fetchImpl);
  if (!pending) return { status: 404, body: { ok: false, message: "Submission not found." } };

  if (action === "approve") {
    await redisPipeline(
      [[
        "HSET",
        DECISIONS_HASH,
        pending.field,
        JSON.stringify({
          id: pending.record.id,
          status: "approved",
          decidedAt: new Date().toISOString(),
        }),
      ]],
      redis,
      fetchImpl,
    );
    return { status: 200, body: { ok: true, submission: publicSubmission(pending.record, "approved") } };
  }

  pending.record.status = "dismissed";
  pending.record.decidedAt = new Date().toISOString();
  await redisPipeline(
    [
      ["HSET", DISMISSED_SUBMISSIONS_HASH, id, JSON.stringify(pending.record)],
      ["HDEL", PENDING_SUBMISSIONS_HASH, pending.field],
      ["HDEL", DECISIONS_HASH, pending.field],
    ],
    redis,
    fetchImpl,
  );
  return { status: 200, body: { ok: true, submission: publicSubmission(pending.record, "dismissed") } };
}

async function readJson(req) {
  if (req.body && typeof req.body === "object") return req.body;
  if (typeof req.body === "string" && req.body) return JSON.parse(req.body);
  const chunks = [];
  let total = 0;
  for await (const chunk of req) {
    total += chunk.length;
    if (total > 8 * 1024) {
      throw Object.assign(new Error("Payload too large."), { status: 413 });
    }
    chunks.push(chunk);
  }
  const text = Buffer.concat(chunks).toString("utf8");
  return text ? JSON.parse(text) : {};
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  const header = req.headers?.authorization || req.headers?.Authorization || "";
  if (!authorizeCurator(header, process.env)) {
    return res.status(401).json({ ok: false, message: "Unauthorized." });
  }
  try {
    if (req.method === "GET") {
      const status = String(req.query?.status || "pending");
      const result = await listCuration(status);
      return res.status(result.status).json(result.body);
    }
    if (req.method === "POST") {
      const body = await readJson(req);
      const result = await decideCuration(body.id, body.action);
      return res.status(result.status).json(result.body);
    }
    res.setHeader("Allow", "GET, POST");
    return res.status(405).json({ ok: false, message: "Method not allowed." });
  } catch (err) {
    const status = err?.status || 500;
    return res.status(status).json({ ok: false, message: status === 413 ? err.message : "Curation request failed." });
  }
}
