import { existsSync } from "node:fs";
import assert from "node:assert/strict";
const base = "http://web:8080";
for (let i = 0; i < 30; i++) {
  try {
    const page = await fetch(base);
    assert.equal(
      page.headers.get("x-design-revision"),
      process.env.DT_REVISION,
    );
    assert.ok((await page.text()).includes("subframe"));
    assert.equal((await fetch(base + "/api/mcp/")).status, 405);
    const tools = await fetch(base + "/api/mcp/", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "tools/list",
        params: {},
      }),
    });
    if (existsSync("./lib/mcp-access.js")) {
      assert.equal(tools.status, 401);
      assert.match(tools.headers.get("www-authenticate"), /^Bearer/);
    } else {
      assert.ok((await tools.json()).result.tools.length);
    }
    const store = await fetch(process.env.KV_REST_API_URL + "/pipeline", {
      method: "POST",
      headers: {
        Authorization: "Bearer " + process.env.KV_REST_API_TOKEN,
        "Content-Type": "application/json",
      },
      body: '[["PING"]]',
    });
    assert.equal((await store.json())[0].result, "PONG");
    process.exit(0);
  } catch (e) {
    if (i === 29) throw e;
  }
  await new Promise((r) => setTimeout(r, 1000));
}
