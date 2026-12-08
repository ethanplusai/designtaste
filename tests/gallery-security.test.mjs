import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { createSavedList } from "../api/lists.js";
import { terminalText } from "../scripts/terminal-text.mjs";
import { relayProxiedHttp } from "../scripts/capture-lib.mjs";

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

function listen(server) {
  return new Promise((resolve) => {
    server.listen(0, "127.0.0.1", () => resolve(server.address().port));
  });
}

test("a truncated HTTP response does not crash the egress proxy", async () => {
  const crashes = [];
  const onCrash = (err) => crashes.push(err);
  process.on("uncaughtException", onCrash);
  const origin = http.createServer((req, res) => {
    res.writeHead(200, { "Content-Length": "80", "Content-Type": "text/plain" });
    res.write("hi");
    setTimeout(() => req.socket.destroy(), 15);
  });
  const originPort = await listen(origin);
  const proxy = http.createServer((req, res) => {
    const upstream = http.request({
      host: "127.0.0.1",
      port: originPort,
      method: req.method,
      path: req.url,
    });
    relayProxiedHttp(req, res, upstream);
  });
  const proxyPort = await listen(proxy);
  await new Promise((resolve) => {
    const client = http.get(`http://127.0.0.1:${proxyPort}/page`, (res) => {
      res.on("error", () => {});
      res.resume();
    });
    client.on("error", () => resolve());
    client.on("close", () => resolve());
    setTimeout(resolve, 400);
  });
  await new Promise((resolve) => setTimeout(resolve, 30));
  origin.close();
  proxy.close();
  process.off("uncaughtException", onCrash);
  assert.equal(crashes.length, 0);
});

test("a browser disconnect cancels the proxied request", async () => {
  let aborted = false;
  const origin = http.createServer((req, res) => {
    req.on("aborted", () => {
      aborted = true;
    });
    res.writeHead(200, { "Content-Type": "text/plain" });
    res.write("partial");
  });
  const originPort = await listen(origin);
  const proxy = http.createServer((req, res) => {
    const upstream = http.request({
      host: "127.0.0.1",
      port: originPort,
      method: req.method,
      path: req.url,
    });
    relayProxiedHttp(req, res, upstream);
  });
  const proxyPort = await listen(proxy);
  await new Promise((resolve) => {
    const client = http.get(`http://127.0.0.1:${proxyPort}/page`, (res) => {
      res.once("data", () => client.destroy());
    });
    client.on("error", () => resolve());
    client.on("close", () => resolve());
    setTimeout(resolve, 400);
  });
  await new Promise((resolve) => setTimeout(resolve, 40));
  origin.close();
  proxy.close();
  assert.equal(aborted, true);
});
