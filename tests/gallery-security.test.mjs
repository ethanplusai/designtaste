import test from "node:test";
import assert from "node:assert/strict";
import { createSavedList } from "../api/lists.js";
import { terminalText } from "../scripts/terminal-text.mjs";

test("terminal text keeps control characters from reaching the console", () => {
  assert.equal(terminalText("Cafe\u001b]52;c;Zm9v\u0007"), "Cafe^[]52;c;Zm9v^G");
  assert.equal(terminalText("ok"), "ok");
});

test("an over-limit client does not spend the shared list quota", async () => {
  const counts = new Map();
  let globalKey = "";
  const fetchImpl = async (_url, init) => {
    const [op, script, , ipKey, gKey, , , ipMax] = JSON.parse(init.body)[0];
    if (op === "SET") return { ok: true, json: async () => [{ result: "OK" }] };
    assert.equal(op, "EVAL");
    assert.ok(script.indexOf("if n > tonumber(ARGV[3])") < script.indexOf("INCR', KEYS[2]"));
    globalKey = gKey;
    const next = (counts.get(ipKey) || 0) + 1;
    counts.set(ipKey, next);
    let shared = counts.get(gKey) || 0;
    let allowed = 1;
    if (next > Number(ipMax)) allowed = 0;
    else {
      shared += 1;
      counts.set(gKey, shared);
    }
    return { ok: true, json: async () => [{ result: [allowed, next, shared] }] };
  };
  const env = { KV_REST_API_URL: "https://redis.example", KV_REST_API_TOKEN: "redis-token" };
  for (let i = 0; i < 15; i++) {
    const created = await createSavedList(
      { ids: ["linear"] },
      { clientKey: "198.51.100.77", env, fetchImpl },
    );
    assert.equal(created.status, 201);
  }
  const blocked = await createSavedList(
    { ids: ["linear"] },
    { clientKey: "198.51.100.77", env, fetchImpl },
  );
  assert.equal(blocked.status, 429);
  assert.equal(counts.get(globalKey), 15);
  const other = await createSavedList(
    { ids: ["linear"] },
    { clientKey: "198.51.100.78", env, fetchImpl },
  );
  assert.equal(other.status, 201);
  assert.equal(counts.get(globalKey), 16);
});
