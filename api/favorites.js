import { typefaces } from "../apps/gallery/typefaces.mjs";
import { studies } from "../apps/gallery/color-data.mjs";
import { createHmac } from "node:crypto";
import sites from "../apps/gallery/sites.json" with { type: "json" };

// Preserve existing production keys even if preview shares the Redis instance.
function sitePrefix(env) {
  return env.VERCEL_ENV === "preview" ? "designtaste:preview:" : "designtaste:";
}
function siteRankingKey(env) {
  return sitePrefix(env) + "favorites";
}
const RATE_WINDOW_MS = 10 * 60 * 1000;
const RATE_MAX_TOGGLES = 60;
const SITE_ID_RE = /^[a-z0-9][a-z0-9-]{0,80}$/;
const KNOWN_SITE_IDS = new Set(sites.map((s) => s.id));

const paletteIds = new Set(studies.map((s) => s.id));
const paletteVoters = new Map();
const fontIds = new Set(typefaces.map((f) => f.id));
const fontVoters = new Map();
function collectionKey(env, font) {
  return (
    "designtaste:{" +
    (env.VERCEL_ENV === "preview" ? "preview-" : "") +
    (font ? "fonts" : "palettes") +
    "}"
  );
}

// A vote and its ranking change must be atomic across concurrent visitors.
// Read aggregate scores with the ordered IDs. Use the same slot for both keys.
const collectionVote = `
  redis.call(ARGV[1], KEYS[1], ARGV[2])
  local count = redis.call('SCARD', KEYS[1])
  if count == 0 then
    redis.call('ZREM', KEYS[2], ARGV[3])
  else
    redis.call('ZADD', KEYS[2], count, ARGV[3])
  end
  return redis.call('ZREVRANGE', KEYS[2], 0, 499, 'WITHSCORES')
`;

const memoryVoters = new Map();
const rateBuckets = new Map();

export function resetFavoritesState() {
  memoryVoters.clear();
  paletteVoters.clear();
  fontVoters.clear();
  rateBuckets.clear();
}

export function isAllowedOrigin(originHeader) {
  if (!originHeader) return true;
  try {
    const u = new URL(originHeader);
    const host = u.hostname.toLowerCase();
    return (
      host === "designtaste.wtf" ||
      host === "www.designtaste.wtf" ||
      host.endsWith(".vercel.app") ||
      host === "localhost" ||
      host === "127.0.0.1"
    );
  } catch {
    return false;
  }
}

function getRedisConfig(env = process.env) {
  const url = (env.KV_REST_API_URL || env.UPSTASH_REDIS_REST_URL || "").replace(
    /\/+$/,
    "",
  );
  const token = env.KV_REST_API_TOKEN || env.UPSTASH_REDIS_REST_TOKEN || "";
  if (!url || !token) return null;
  return { url, token };
}

async function redisPipeline(commands, config, fetchImpl = fetch) {
  const res = await fetchImpl(`${config.url}/pipeline`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${config.token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(commands),
  });
  if (!res.ok) {
    throw new Error(`Redis pipeline error (${res.status})`);
  }
  const data = await res.json();
  if (!Array.isArray(data)) {
    throw new Error("Invalid Redis pipeline response");
  }
  return data.map((entry) => {
    if (entry && entry.error) throw new Error(entry.error);
    return entry?.result;
  });
}

function hashVoter(clientKey, salt) {
  return createHmac("sha256", salt)
    .update(String(clientKey || "anonymous").slice(0, 120))
    .digest("hex")
    .slice(0, 24);
}

function checkToggleRate(clientKey, now = Date.now()) {
  const key = String(clientKey || "unknown").slice(0, 120);
  const recent = (rateBuckets.get(key) || []).filter(
    (t) => now - t < RATE_WINDOW_MS,
  );
  if (recent.length >= RATE_MAX_TOGGLES) {
    rateBuckets.set(key, recent);
    const retryAfter = Math.max(
      1,
      Math.ceil((RATE_WINDOW_MS - (now - recent[0])) / 1000),
    );
    return { allowed: false, retryAfter };
  }
  recent.push(now);
  rateBuckets.set(key, recent);
  if (rateBuckets.size > 500) {
    for (const [k, list] of rateBuckets) {
      if (!list.some((t) => now - t < RATE_WINDOW_MS)) rateBuckets.delete(k);
    }
  }
  return { allowed: true, retryAfter: 0 };
}

function memoryRanking(voters) {
  return [...voters.entries()]
    .map(([id, set]) => [id, set.size])
    .filter(([, count]) => count > 0)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([id]) => id);
}

function scoredRanking(rows, allowed) {
  const ranking = [],
    counts = {};
  for (let i = 0; i < rows.length; i += 2) {
    const id = rows[i],
      count = Number(rows[i + 1]);
    if (!allowed.has(id) || !Number.isSafeInteger(count) || count < 1) continue;
    ranking.push(id);
    counts[id] = count;
  }
  return { ranking, counts };
}

function localRanking(voters) {
  const ranking = memoryRanking(voters);
  return {
    ranking,
    counts: Object.fromEntries(ranking.map((id) => [id, voters.get(id).size])),
  };
}

export async function getFavoritesRanking({
  palette = false,
  font = false,
  env = process.env,
  fetchImpl = fetch,
} = {}) {
  const redis = getRedisConfig(env);
  const voters = font ? fontVoters : palette ? paletteVoters : memoryVoters;
  if (!redis) {
    return {
      status: 200,
      body: { ok: true, ...localRanking(voters), persistent: false },
    };
  }
  try {
    // Public totals only. Never return voter sets or hashes.
    const [ranking] = await redisPipeline(
      [
        [
          "ZREVRANGEBYSCORE",
          palette || font ? collectionKey(env, font) : siteRankingKey(env),
          "+inf",
          "1",
          "WITHSCORES",
          "LIMIT",
          "0",
          "500",
        ],
      ],
      redis,
      fetchImpl,
    );
    if (!Array.isArray(ranking)) throw new Error("Invalid ranking");
    const result = scoredRanking(
      ranking,
      font ? fontIds : palette ? paletteIds : KNOWN_SITE_IDS,
    );
    return { status: 200, body: { ok: true, ...result, persistent: true } };
  } catch {
    return { status: 503, body: { ok: false } };
  }
}

export async function recordFavoriteToggle(
  body,
  {
    clientKey = "anonymous",
    env = process.env,
    fetchImpl = fetch,
    skipRateLimit = false,
  } = {},
) {
  if (!body || typeof body !== "object") {
    return {
      status: 400,
      body: { ok: false, message: "Send a JSON body with site id and action." },
    };
  }

  const id = String(body.id || "").trim();
  const action = String(body.action || "").trim();
  const font = body.kind === "font";
  const palette = body.kind === "palette";
  if (
    !SITE_ID_RE.test(id) ||
    !(font ? fontIds : palette ? paletteIds : KNOWN_SITE_IDS).has(id)
  ) {
    return {
      status: 400,
      body: { ok: false, message: "Invalid favorite identifier." },
    };
  }
  if (action !== "add" && action !== "remove") {
    return {
      status: 400,
      body: { ok: false, message: "Action must be add or remove." },
    };
  }

  if (!skipRateLimit) {
    const rate = checkToggleRate(clientKey);
    if (!rate.allowed) {
      return {
        status: 429,
        retryAfter: rate.retryAfter,
        body: { ok: false, message: "Too many favorite updates right now." },
      };
    }
  }

  const salt =
    env.FAVORITES_HASH_SALT ||
    env.KV_REST_API_TOKEN ||
    env.UPSTASH_REDIS_REST_TOKEN ||
    "designtaste-favorites-v1";
  const voterHash = hashVoter(clientKey, salt);
  const redis = getRedisConfig(env);

  if (!redis) {
    const voters = font ? fontVoters : palette ? paletteVoters : memoryVoters;
    let set = voters.get(id);
    if (!set) {
      set = new Set();
      voters.set(id, set);
    }
    if (action === "add") set.add(voterHash);
    else set.delete(voterHash);
    if (set.size === 0) voters.delete(id);
    return {
      status: 200,
      body: {
        ok: true,
        persistent: false,
        ...(palette || font ? localRanking(voters) : { count: set.size }),
      },
    };
  }

  try {
    if (palette || font) {
      const key = collectionKey(env, font);
      const [ranking] = await redisPipeline(
        [
          [
            "EVAL",
            collectionVote,
            2,
            key + ":voters:" + id,
            key,
            action === "add" ? "SADD" : "SREM",
            voterHash,
            id,
          ],
        ],
        redis,
        fetchImpl,
      );
      if (!Array.isArray(ranking)) throw new Error("Invalid ranking");
      return {
        status: 200,
        body: {
          ok: true,
          persistent: true,
          ...scoredRanking(ranking, font ? fontIds : paletteIds),
        },
      };
    }
    const voterKey = sitePrefix(env) + "fav:voters:" + id;
    const op = action === "add" ? "SADD" : "SREM";
    const [, rawCount] = await redisPipeline(
      [
        [op, voterKey, voterHash],
        ["SCARD", voterKey],
      ],
      redis,
      fetchImpl,
    );
    const count = Number(rawCount) || 0;
    const syncCmd =
      count > 0
        ? ["ZADD", siteRankingKey(env), String(count), id]
        : ["ZREM", siteRankingKey(env), id];
    await redisPipeline([syncCmd], redis, fetchImpl);
    return { status: 200, body: { ok: true, persistent: true, count } };
  } catch {
    return {
      status: 503,
      body: { ok: false, message: "Could not save favorite right now." },
    };
  }
}

async function readJsonBody(req) {
  if (req.body && typeof req.body === "object") return req.body;
  if (typeof req.body === "string") return JSON.parse(req.body);
  const chunks = [];
  let total = 0;
  for await (const chunk of req) {
    total += chunk.length;
    if (total > 4 * 1024) {
      throw Object.assign(new Error("Payload too large."), { status: 413 });
    }
    chunks.push(chunk);
  }
  const text = Buffer.concat(chunks).toString("utf8");
  return text ? JSON.parse(text) : {};
}

export default async function handler(req, res) {
  if (req.method === "GET") {
    res.setHeader(
      "Cache-Control",
      "public, s-maxage=15, stale-while-revalidate=60",
    );
    const kind = new URL(req.url || "/", "http://localhost").searchParams.get(
      "kind",
    );
    const result = await getFavoritesRanking({
      palette: kind === "palette",
      font: kind === "font",
    });
    if (result.status !== 200) res.setHeader("Cache-Control", "no-store");
    return res.status(result.status).json(result.body);
  }

  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") {
    res.setHeader("Allow", "GET, POST");
    return res.status(405).json({ ok: false, message: "Method not allowed." });
  }

  const origin = req.headers?.origin || req.headers?.referer || "";
  if (origin && !isAllowedOrigin(origin)) {
    return res.status(403).json({ ok: false, message: "Origin not allowed." });
  }

  const realIp = String(
    req.headers?.["x-real-ip"] ||
      req.headers?.["x-vercel-forwarded-for"] ||
      req.headers?.["x-forwarded-for"] ||
      "",
  )
    .split(",")[0]
    .trim();
  const clientKey = realIp || req.socket?.remoteAddress || "anonymous";

  try {
    const body = await readJsonBody(req);
    const result = await recordFavoriteToggle(body, { clientKey });
    if (result.retryAfter) {
      res.setHeader("Retry-After", String(result.retryAfter));
    }
    return res.status(result.status).json(result.body);
  } catch (err) {
    const status = err?.status || 400;
    return res.status(status).json({
      ok: false,
      message: err?.message || "Invalid favorite update.",
    });
  }
}
