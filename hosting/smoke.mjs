import { existsSync } from "node:fs";
import assert from "node:assert/strict";
const site = "http://web";
const get = (path, body) =>
  fetch(
    site + path,
    body
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      : {},
  );
for (let i = 0; i < 30; i++) {
  try {
    if ((await get("/api/favorites/")).ok) break;
  } catch {}
  await new Promise((r) => setTimeout(r, 500));
}
assert.equal((await get("/api/mcp/")).status, 405);
const m = await get("/api/mcp/", {
  jsonrpc: "2.0",
  id: 1,
  method: "tools/list",
  params: {},
});
const gated = existsSync("./lib/mcp-access.js");
if (gated) assert.equal(m.status, 401);
else assert.ok((await m.json()).result.tools.length);
assert.equal((await get("/api/curation/")).status, 401);
assert.equal((await get("/api/mcp-app")).status, 404);
for (let i = 0; i < 25; i++) {
  try {
    const ping = await fetch(process.env.KV_REST_API_URL + "/pipeline", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + process.env.KV_REST_API_TOKEN,
      },
      body: JSON.stringify([["PING"]]),
    });
    if ((await ping.json())[0].result === "PONG") break;
  } catch {}
  await new Promise((r) => setTimeout(r, 300));
}
const r = await get("/api/lists/", { ids: ["subframe"], title: "Local" });
const list = await r.json();
assert.equal(r.status, 201, JSON.stringify(list));
assert.equal(list.persistent, true);
const saved = await get("/api/lists/?id=" + list.id);
assert.equal(saved.status, 200);
const html = await (await get("/")).text();
assert.ok(html.includes("subframe") && !html.includes("/_vercel/insights/"));
assert.equal((await get("/sites/subframe/")).status, 200);
assert.equal((await get("/missing-page/")).status, 404);
assert.equal(
  (await get("/images/subframe-thumb.jpg")).headers.get(
    "access-control-allow-origin",
  ),
  "*",
);
const account = await get("/api/account/");
if (existsSync("./api/account.js")) {
  assert.equal(account.status, 401);
  const { initial, accountKey, sessionKey, seal, nonce, redis, origin } =
    await import("./lib/accounts.js");
  const user = initial({ id: 54, login: "local-check" }),
    token = nonce();
  const key = accountKey(user.id),
    sk = sessionKey(token);
  await redis("SET", key, seal(key, user));
  await redis("SET", sk, seal(sk, user.id), "EX", 60);
  const headers = {
    cookie: "__Host-dt=" + token,
    origin,
    "content-type": "application/json",
  };
  if (gated) {
    const access = (operation) =>
      fetch(site + "/api/account/", {
        method: "POST",
        headers,
        body: JSON.stringify({ action: "mcp", operation, id: user.id }),
      });
    const { token: bearer } = await (await access("connect")).json();
    assert.ok(bearer);
    const rpc = (token) =>
      fetch(site + "/api/mcp/", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: "Bearer " + token,
        },
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: 1,
          method: "tools/list",
          params: {},
        }),
      });
    assert.ok((await (await rpc(bearer)).json()).result.tools.length);
    await redis(
      "SET",
      "dt:mcp:quota:54:86400:" + Math.floor(Date.now() / 86400000),
      "1000",
      "EX",
      60,
    );
    assert.equal((await rpc(bearer)).status, 429);
    assert.equal((await access("disconnect")).status, 200);
    assert.equal((await rpc(bearer)).status, 401);
    const fresh = await (await access("connect")).json();
    assert.equal((await rpc(fresh.token)).status, 429);
    console.log("MCP auth, revocation and account quota passed");
  }
  const response = await fetch(site + "/api/account/", {
    method: "POST",
    headers,
    body: JSON.stringify({
      id: user.id,
      version: 0,
      action: "board",
      name: "Private check",
      site: "subframe",
    }),
  });
  assert.equal(response.status, 200);
  assert.deepEqual((await response.json()).boards[0].ids, ["subframe"]);
  assert.equal((await get("/api/account/?profile=54")).status, 404);
  assert.equal(
    (
      await fetch(site + "/api/submit/", {
        method: "POST",
        headers: { origin, "content-type": "application/json" },
        body: "{}",
      })
    ).status,
    401,
  );
  console.log(
    "Encrypted accounts, atomic board updates and submission boundary passed",
  );
}
console.log("Gallery, MCP and local storage passed");
