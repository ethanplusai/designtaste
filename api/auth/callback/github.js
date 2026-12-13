import {
  callback,
  nonce,
  cookie,
  read,
  redis,
  seal,
  accountKey,
  sessionKey,
  initial,
} from "../../../lib/accounts.js";

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "private, no-store");
  res.setHeader("Referrer-Policy", "no-referrer");
  const clear = cookie("oauth", "", 0);
  res.setHeader("Set-Cookie", clear);
  try {
    const q = new URL(req.url, callback).searchParams;
    const [state, verifier, dest] = read(req, "oauth").split(".");
    if (
      req.method !== "GET" ||
      req.headers.host !== new URL(callback).host ||
      !state ||
      !verifier ||
      q.get("state") !== state ||
      !q.get("code")
    )
      throw Error();
    const token = await fetch("https://github.com/login/oauth/access_token", {
      method: "POST",
      headers: { Accept: "application/json" },
      body: new URLSearchParams({
        client_id: process.env.GITHUB_CLIENT_ID,
        client_secret: process.env.GITHUB_CLIENT_SECRET,
        code: q.get("code"),
        redirect_uri: callback,
        code_verifier: verifier,
      }),
      signal: AbortSignal.timeout(8000),
    });
    if (!token.ok) throw Error();
    const { access_token } = await token.json();
    if (!access_token) throw Error();
    const response = await fetch("https://api.github.com/user", {
      headers: {
        Authorization: "Bearer " + access_token,
        "User-Agent": "DesignTaste",
      },
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) throw Error();
    const account = initial(await response.json()),
      k = accountKey(account.id);
    await redis("SET", k, seal(k, account), "NX");
    const value = nonce(),
      sk = sessionKey(value),
      ttl = 30 * 86400;
    if ((await redis("SET", sk, seal(sk, account.id), "EX", ttl)) !== "OK")
      throw Error();
    res.setHeader("Set-Cookie", [
      clear,
      cookie("dt", value, ttl),
      cookie("member", "1", ttl, false),
    ]);
    return res.redirect(303, dest === "submit" ? "/submit/" : "/account/");
  } catch {
    return res.redirect(303, "/account/?error=1");
  }
}
