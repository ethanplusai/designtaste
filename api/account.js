import { manageAccess } from "../lib/mcp-access.js";
import {
  origin,
  callback,
  nonce,
  digest,
  cookie,
  read,
  fail,
  errors,
  checkWrite,
  redis,
  seal,
  open,
  accountKey,
  sessionKey,
  requireUser,
  visible,
  update,
} from "../lib/accounts.js";

function login(req, res, q) {
  const client_id = process.env.GITHUB_CLIENT_ID;
  if (
    !client_id ||
    !process.env.GITHUB_CLIENT_SECRET ||
    !process.env.DT_ACCOUNT_KEY ||
    req.headers.host !== new URL(origin).host
  )
    fail(503, "GitHub sign-in is unavailable on this host.");
  const state = nonce(),
    verifier = nonce();
  const params = new URLSearchParams({
    client_id,
    redirect_uri: callback,
    state,
    scope: "",
    code_challenge: digest(verifier),
    code_challenge_method: "S256",
  });
  res.setHeader(
    "Set-Cookie",
    cookie(
      "oauth",
      state + "." + verifier + "." + (q.has("submit") ? "submit" : "account"),
      600,
    ),
  );
  return res.redirect(
    302,
    "https://github.com/login/oauth/authorize?" + params,
  );
}
export default async function handler(req, res) {
  res.setHeader("Cache-Control", "private, no-store");
  try {
    const q = new URL(req.url, origin).searchParams;
    if (req.method === "GET") {
      if (q.has("login")) return login(req, res, q);
      const pub = q.has("profile");
      const id = pub ? q.get("profile") : await requireUser(req);
      if (!/^[1-9]\d{0,15}$/.test(id)) fail(404, "Profile unavailable.");
      const k = accountKey(id),
        raw = await redis("GET", k);
      if (!raw) fail(404, "Profile unavailable.");
      const a = open(k, raw);
      return res.status(200).json(pub ? visible(a) : a);
    }
    if (req.method !== "POST") fail(405, "Method not allowed.");
    checkWrite(req);
    const id = await requireUser(req);
    if (req.body?.action === "mcp") {
      if (req.body.id !== id)
        fail(409, "Account changed. Refresh to continue.");
      return res.status(200).json(await manageAccess(id, req.body.operation));
    }
    if (req.body?.action === "logout") {
      await redis("DEL", sessionKey(read(req, "dt")));
      res.setHeader("Set-Cookie", [
        cookie("dt", "", 0),
        cookie("member", "", 0, false),
      ]);
      return res.status(200).json({ ok: true });
    }
    if (JSON.stringify(req.body || {}).length > 20000)
      fail(413, "Too much data.");
    const k = accountKey(id),
      raw = await redis("GET", k);
    if (!raw) fail(401, "Sign in again.");
    const next = update(open(k, raw), req.body);
    const saved = await redis(
      "EVAL",
      "if redis.call('GET',KEYS[1]) ~= ARGV[1] then return 0 end redis.call('SET',KEYS[1],ARGV[2]) return 1",
      1,
      k,
      raw,
      seal(k, next),
    );
    if (saved !== 1) fail(409, "Your account changed. Refresh before saving.");
    return res.status(200).json(next);
  } catch (e) {
    return errors(res, e);
  }
}
