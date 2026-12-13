import test from "node:test";
import assert from "node:assert/strict";
import mcp from "../api/mcp.js";
import account from "../api/account.js";
import { seal, sessionKey, nonce, origin } from "../lib/accounts.js";
import { info } from "../apps/gallery/render.mjs";

const message = { jsonrpc: "2.0", id: 1, method: "tools/list", params: {} };
async function call(handler, body, headers = {}, method = "POST") {
  const res = {
    headers: {},
    setHeader(k, v) {
      this.headers[k] = v;
    },
    status(code) {
      this.code = code;
      return this;
    },
    json(data) {
      this.data = data;
    },
    end() {},
  };
  await handler({ method, url: "/", headers, body }, res);
  return res;
}
test("MCP POST fails closed before parsing anonymous input; GET and preflight never charge storage", async (t) => {
  t.mock.method(globalThis, "fetch", () => assert.fail("unexpected KV call"));
  for (const h of [
    {},
    { authorization: "Bearer unrelated" },
    { cookie: "__Host-member=1" },
  ]) {
    const res = await call(mcp, "{", h);
    assert.equal(res.code, 401);
    assert.match(res.headers["WWW-Authenticate"], /Bearer/);
  }
  assert.equal((await call(mcp, null, {}, "GET")).code, 405);
  const options = await call(mcp, null, {}, "OPTIONS");
  assert.equal(options.code, 204);
  assert.match(
    options.headers["Access-Control-Allow-Headers"],
    /Authorization/,
  );
  assert.match(info("mcp"), /DESIGNTASTE_MCP_TOKEN/);
});
test("only an authenticated account can create and disconnect MCP access; batches count individually", async (t) => {
  Object.assign(process.env, {
    KV_REST_API_URL: "https://redis.invalid",
    KV_REST_API_TOKEN: "test",
    DT_ACCOUNT_KEY: nonce(),
  });
  const cookie = nonce(),
    session = sessionKey(cookie),
    db = new Map([[session, seal(session, "42")]]);
  let charge,
    quota = 0;
  t.mock.method(globalThis, "fetch", async (url, opts) => {
    const [cmd, key, v, k, minute, day, hash, cost] = JSON.parse(opts.body);
    let result = null;
    if (cmd === "GET") result = db.get(key) ?? null;
    if (cmd === "SET" && !db.has(key)) {
      db.set(key, v);
      result = "OK";
    }
    if (cmd === "DEL") result = +db.delete(key);
    if (cmd === "EVAL") {
      assert.match(minute, /quota:42:60:/);
      assert.match(day, /quota:42:86400:/);
      charge = cost;
      result = db.get(k) === hash ? quota : -1;
    }
    return Response.json({ result });
  });
  const manage = (operation, id = "42", auth = true) =>
    call(
      account,
      { action: "mcp", id, operation },
      {
        origin,
        "content-type": "application/json",
        cookie: auth ? "__Host-dt=" + cookie : "",
      },
    );
  assert.equal((await manage("connect", "42", false)).code, 401);
  assert.equal((await manage("connect", "43")).code, 409);
  const { token } = (await manage("connect")).data;
  assert.ok(token.startsWith("dtm_"));
  assert.equal((await manage("connect")).code, 409);
  assert.ok(![...db.values()].includes(token));
  const headers = { authorization: "Bearer " + token };
  const res = await call(mcp, [message, message], headers);
  assert.equal(res.code, 200);
  assert.equal(charge, 2);
  assert.ok(res.data[0].result.tools.length);
  const time = t.mock.method(Date, "now", () => Number.MAX_SAFE_INTEGER);
  assert.equal((await call(mcp, message, headers)).code, 401);
  time.mock.restore();
  quota = 30;
  const limited = await call(mcp, message, headers);
  assert.equal(limited.code, 429);
  assert.equal(limited.headers["Retry-After"], "30");
  await manage("disconnect");
  assert.equal((await call(mcp, message, headers)).code, 401);
});
