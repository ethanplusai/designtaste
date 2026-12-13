import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
} from "node:crypto";
import sites from "../apps/gallery/sites.json" with { type: "json" };

// Never derive the OAuth callback or write origin from a request header.
const preview = process.env.VERCEL_ENV === "preview";
const branch = process.env.VERCEL_BRANCH_URL;
const previewHost = /^[a-z0-9-]+\.vercel\.app$/.test(branch)
  ? branch
  : "invalid.invalid";
export const origin = preview ? "https://" + previewHost : "https://designtaste.wtf";
export const accountPrefix = preview ? "dt:preview:" + previewHost + ":" : "dt:";
export const callback = origin + "/api/auth/callback/github";
const known = new Set(sites.map((s) => s.id));
export const nonce = () => randomBytes(32).toString("base64url");
export const digest = (s) => createHash("sha256").update(s).digest("base64url");
export const cookie = (name, value, seconds, hidden = true) =>
  `__Host-${name}=${value}; Path=/; Secure; SameSite=Lax; Max-Age=${seconds}${hidden ? "; HttpOnly" : ""}`;
export function read(req, name) {
  return (
    req.headers.cookie
      ?.split(/; */)
      .find((x) => x.startsWith("__Host-" + name + "="))
      ?.split("=")[1] || ""
  );
}
export function fail(status, message) {
  throw Object.assign(new Error(message), { status });
}
export function errors(res, e) {
  return res
    .status(e.status || 503)
    .json({
      message: e.status
        ? e.message
        : "Account service unavailable. Please try again later.",
    });
}
export function checkWrite(req) {
  if (
    req.headers.origin !== origin ||
    !/^application\/json(?:;|$)/i.test(req.headers["content-type"] || "")
  )
    fail(403, "Use the DesignTaste website.");
}
export async function redis(...args) {
  const { KV_REST_API_URL: url, KV_REST_API_TOKEN: token } = process.env;
  if (!url || !token) throw Error();
  const r = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: "Bearer " + token,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(args),
    signal: AbortSignal.timeout(5000),
  });
  if (!r.ok) throw Error();
  const data = await r.json();
  if (data.error || !("result" in data)) throw Error();
  return data.result;
}
// The gallery KV is also available to previews. Authenticate and encrypt
// records with a separate production-only key, binding each to its Redis key.
function key() {
  const k = process.env.DT_ACCOUNT_KEY;
  if (!k || k.length < 32) throw Error();
  return createHash("sha256").update(k).digest();
}
export function seal(id, data) {
  const iv = randomBytes(12),
    c = createCipheriv("aes-256-gcm", key(), iv);
  c.setAAD(Buffer.from(id));
  return Buffer.concat([
    iv,
    c.update(JSON.stringify(data)),
    c.final(),
    c.getAuthTag(),
  ]).toString("base64");
}
export function open(id, raw) {
  const b = Buffer.from(raw, "base64"),
    c = createDecipheriv("aes-256-gcm", key(), b.subarray(0, 12));
  c.setAAD(Buffer.from(id));
  c.setAuthTag(b.subarray(-16));
  return JSON.parse(
    Buffer.concat([c.update(b.subarray(12, -16)), c.final()]).toString(),
  );
}
export const accountKey = (id) => accountPrefix + "user:" + id;
export const sessionKey = (value) => accountPrefix + "session:" + digest(value);
export async function requireUser(req) {
  const value = read(req, "dt");
  if (/^[\w-]{43}$/.test(value)) {
    const k = sessionKey(value),
      raw = await redis("GET", k);
    if (raw) return open(k, raw);
  }
  fail(401, "Sign in with GitHub to continue.");
}
function field(v, max, required = false) {
  if (typeof v !== "string" || v.length > max || (required && !v.trim()))
    fail(400, "Check the field length and required details.");
  return v.trim();
}
function website(v) {
  try {
    const u = new URL(field(v, 500, true));
    if (
      u.protocol === "https:" &&
      !u.username &&
      !u.password &&
      u.hostname.includes(".") &&
      u.href.length <= 500
    )
      return u.href;
  } catch {}
  fail(400, "Enter a full HTTPS link.");
}
export function initial(user) {
  if (!Number.isSafeInteger(user.id) || !user.login) throw Error();
  let url = "";
  if (user.blog)
    try {
      url = website(user.blog);
    } catch {}
  return {
    id: String(user.id),
    login: user.login,
    name: (user.name || user.login).slice(0, 80),
    bio: (user.bio || "").slice(0, 240),
    location: (user.location || "").slice(0, 80),
    url,
    public: false,
    likes: [],
    links: [],
    work: [],
    boards: [],
    version: 0,
  };
}
export function visible(a) {
  if (!a.public) {
    if (!a.work.length) fail(404, "This profile is private or unavailable.");
    return { work: a.work };
  }
  const { id, login, name, bio, url, location, likes, links, work } = a;
  return { id, login, name, bio, url, location, likes, links, work };
}
export function update(a, b) {
  if (!b || b.id !== a.id || b.version !== a.version)
    fail(409, "Your account changed. Refresh before saving.");
  switch (b.action) {
    case "profile":
      Object.assign(a, {
        name: field(b.name, 80, true),
        bio: field(b.bio, 240),
        location: field(b.location, 80),
        url: b.url ? website(b.url) : "",
        public: b.public === true,
      });
      break;
    case "likes":
      if (
        !Array.isArray(b.ids) ||
        b.ids.length > known.size ||
        !b.ids.every((id) => known.has(id))
      )
        fail(400, "Choose sites in the library.");
      a.likes = [...new Set(b.ids)];
      break;
    case "board":
      if (a.boards.length >= 30) fail(400, "Up to 30 boards.");
      a.boards.unshift({
        key: nonce(),
        name: field(b.name, 60, true),
        ids: known.has(b.site) ? [b.site] : [],
      });
      break;
    case "pin": {
      const board = a.boards.find((x) => x.key === b.key);
      if (!board || !known.has(b.site))
        fail(400, "Choose a board and library site.");
      board.ids = board.ids.includes(b.site)
        ? board.ids.filter((id) => id !== b.site)
        : [b.site, ...board.ids];
      break;
    }
    case "work":
    case "links": {
      if (b.action === "work" && b.confirmed !== true)
        fail(400, "Confirm this is your own work and will be public.");
      const list = a[b.action];
      if (list.length >= 50) fail(400, "Up to 50 links per section.");
      list.unshift({
        key: nonce(),
        name: field(b.name, 100, true),
        url: website(b.url),
        note: field(b.note, 240),
        ...(b.action === "work"
          ? { confirmedAt: new Date().toISOString() }
          : {}),
      });
      break;
    }
    case "remove":
      if (!["links", "boards", "work"].includes(b.section))
        fail(400, "Choose an item.");
      a[b.section] = a[b.section].filter((x) => x.key !== b.key);
      break;
    default:
      fail(400, "Unknown change.");
  }
  a.version++;
  if (Buffer.byteLength(JSON.stringify(a)) > 120000)
    fail(400, "Account full. Remove an item before adding more.");
  return a;
}
