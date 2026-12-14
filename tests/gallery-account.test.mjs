import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { JSDOM } from "jsdom";
import { info } from "../apps/gallery/render.mjs";
import {
  initial,
  update,
  visible,
  origin,
  digest,
  seal,
  open,
} from "../lib/accounts.js";
import api from "../api/account.js";
import callback from "../api/auth/callback/github.js";
import submit from "../api/submit.js";
import { handleMcpMessage } from "../api/mcp.js";

const github = {
  id: 24,
  name: "Lee",
  login: "lee",
  bio: "Studio",
  email: "ignored@example.org",
};
function response() {
  return {
    headers: {},
    setHeader(k, v) {
      this.headers[k] = v;
    },
    status(status) {
      this.code = status;
      return this;
    },
    json(body) {
      this.body = body;
    },
    redirect(code, url) {
      this.code = code;
      this.url = url;
    },
  };
}
const headers = {
  origin,
  host: new URL(origin).host,
  "content-type": "application/json",
};
test("private means only explicitly published work escapes, boards never do", () => {
  const a = initial(github);
  const change = (action, data) =>
    update(a, { action, id: a.id, version: a.version, ...data });
  assert.equal(a.public, false);
  assert.throws(() => visible(a), /private/);
  change("board", { name: "Client" });
  change("pin", { key: a.boards[0].key, site: "subframe" });
  assert.deepEqual(a.likes, []);
  change("likes", { ids: ["subframe"] });
  const entry = {
    name: "Design",
    url: "https://design.example",
    note: "Made this",
  };
  change("links", entry);
  assert.throws(() => change("work", entry), /Confirm/);
  assert.throws(
    () => change("links", { ...entry, url: "javascript:alert()" }),
    /HTTPS/,
  );
  change("work", { ...entry, confirmed: true });
  assert.deepEqual(Object.keys(visible(a)), ["work"]);
  change("profile", {
    name: "Lee",
    bio: "New",
    url: "",
    location: "",
    public: true,
  });
  assert.equal(visible(a).links.length, 1);
  assert.equal(visible(a).likes[0], "subframe");
  assert.equal(visible(a).boards, undefined);
  assert.equal(a.email, undefined);
  assert.throws(() => change("board", { id: "25", name: "bad" }), /changed/);
  assert.throws(() => change("likes", { version: 0, ids: [] }), /changed/);
  change("remove", { section: "work", key: a.work[0].key });
  assert.equal(visible(a).work.length, 0);
});
test("anonymous and cross-site writes are blocked, including the MCP shortcut", async () => {
  for (const handler of [api, submit]) {
    for (const [header, status] of [
      [headers, 401],
      [{ ...headers, origin: "https://other.vercel.app" }, 403],
    ]) {
      const res = response();
      await handler(
        { url: "/", method: "POST", headers: header, body: {} },
        res,
      );
      assert.equal(res.code, status);
    }
  }
  const result = await handleMcpMessage({
    jsonrpc: "2.0",
    id: 1,
    method: "tools/call",
    params: { name: "submit_site", arguments: { url: "https://example.org" } },
  });
  assert.match(result.result.content[0].text, /Nothing has been submitted/);
});
test("GitHub state, PKCE, encrypted storage, session and sign out", async (t) => {
  Object.assign(process.env, {
    GITHUB_CLIENT_ID: "client",
    GITHUB_CLIENT_SECRET: "test",
    KV_REST_API_TOKEN: "test",
    KV_REST_API_URL: "https://redis.invalid",
    DT_ACCOUNT_KEY: "x".repeat(32),
  });
  const db = new Map();
  const login = response();
  await api({ method: "GET", url: "/?login&submit", headers }, login);
  const params = new URL(login.url).searchParams;
  assert.equal(params.get("redirect_uri"), origin + "/api/auth/callback/github");
  const cookie = login.headers["Set-Cookie"].split(";")[0];
  let exchanged = false;
  t.mock.method(globalThis, "fetch", async (url, opts) => {
    if (url.startsWith("https://github.com/")) {
      exchanged = true;
      assert.equal(opts.body.get("redirect_uri"), params.get("redirect_uri"));
      assert.equal(opts.body.get("client_id"), params.get("client_id"));
      assert.equal(
        digest(opts.body.get("code_verifier")),
        (opts.body.get("code") === "second" ? next : params).get("code_challenge"),
      );
      return Response.json({ access_token: "mock" });
    }
    if (url === "https://api.github.com/user") return Response.json(github);
    assert.equal(url, "https://redis.invalid");
    const [cmd, k, v, key, old, value] = JSON.parse(opts.body);
    let result = null;
    if (cmd === "GET") result = db.get(k) ?? null;
    if (cmd === "SET" && !(key === "NX" && db.has(k))) {
      db.set(k, v);
      result = "OK";
    }
    if (cmd === "DEL") result = +db.delete(k);
    if (cmd === "EVAL" && db.get(key) === old) {
      db.set(key, value);
      result = 1;
    }
    return Response.json({ result });
  });
  const auth = async (state, host = headers.host) => {
    const res = response();
    await callback(
      { url: "/?code=abc&state=" + state, headers: { ...headers, host, cookie }, method: "GET" },
      res,
    );
    return res;
  };
  assert.match((await auth("wrong")).url, /error/);
  assert.match((await auth(params.get("state"), "unrelated.vercel.app")).url, /error/);
  assert.equal(exchanged, false);
  const result = await auth(params.get("state"));
  assert.equal(result.url, "/submit/");
  assert.match(result.headers["Set-Cookie"][1], /HttpOnly/);
  const h = {
    ...headers,
    cookie: result.headers["Set-Cookie"][1].split(";")[0],
  };
  const call = async (body) => {
    const r = response();
    await api({ headers: h, method: body ? "POST" : "GET", url: "/", body }, r);
    return r;
  };
  assert.equal((await call()).body.name, "Lee");
  assert.equal(
    (
      await call({
        action: "board",
        id: "24",
        version: 0,
        name: "Private client",
      })
    ).body.boards.length,
    1,
  );
  assert.doesNotMatch(JSON.stringify([...db]), /Private client/);
  assert.throws(() => open("other", seal("mine", "secret")));
  assert.equal((await call({ action: "logout" })).code, 200);
  assert.equal((await call()).code, 401);

  // A fresh GitHub login must recover the same encrypted account.
  const again = response();
  await api({ method: "GET", url: "/?login", headers }, again);
  const next = new URL(again.url).searchParams;
  assert.notEqual(next.get("state"), params.get("state"));
  const returning = response();
  await callback(
    {
      method: "GET",
      headers: { ...headers, cookie: again.headers["Set-Cookie"].split(";")[0] },
      url: "/?code=second&state=" + next.get("state"),
    },
    returning,
  );
  assert.equal(returning.url, "/account/");
  h.cookie = returning.headers["Set-Cookie"][1].split(";")[0];
  assert.equal((await call()).body.boards[0].name, "Private client");
});
test("profile UI escapes text and separates public and private views", async () => {
  const script = readFileSync(
    new URL("../apps/gallery/account.js", import.meta.url),
    "utf8",
  );
  for (const owner of [true, false]) {
    const d = new JSDOM(info("account"), {
      runScripts: "outside-only",
      url: origin + "/account/" + (owner ? "" : "?profile=24"),
    });
    const doc = d.window.document;
    if (owner) doc.cookie = "__Host-member=1; Secure; Path=/";
    const a = initial({ ...github, name: "<img onerror=bad>" });
    a.public = true;
    d.window.fetch = async (url) =>
      Response.json(
        url.includes("account-sites") ? [] : owner ? a : visible(a),
      );
    d.window.eval(script);
    await new Promise((resolve) => setImmediate(resolve));
    assert.equal(doc.querySelector("#studio h1").textContent, a.name);
    assert.equal(doc.querySelectorAll("[onerror]").length, 0);
    assert.equal(Boolean(doc.querySelector('[data-key="boards"]')), owner);
    assert.equal(Boolean(doc.querySelector('[name="confirmed"]')), owner);
    assert.equal(doc.querySelector("[data-submit-form]").hidden, !owner);
    const menu = doc.querySelector("#dt-menu");
    assert.equal(Boolean(menu), owner);
    if (owner) {
      assert.equal(doc.querySelector(".dt-avatar").pathname, "/account/");
      assert.equal(doc.querySelector(".dt-avatar img").src, "https://avatars.githubusercontent.com/u/24?s=176");
      assert.equal(menu.querySelector("strong").textContent, a.name);
      assert.deepEqual(
        [...menu.querySelectorAll("a")].map((link) => link.search),
        ["", "?action=profile", "?action=work", "?action=links", "?action=boards"],
      );
      const toggle = doc.querySelector(".dt-toggle");
      assert.ok(menu.hasAttribute("inert"));
      toggle.click();
      assert.equal(toggle.getAttribute("aria-expanded"), "true");
      assert.ok(!menu.hasAttribute("inert"));
      menu.querySelector("a").focus();
      doc.dispatchEvent(new d.window.KeyboardEvent("keydown", { key: "Escape" }));
      assert.equal(doc.activeElement, toggle);
      assert.ok(menu.hasAttribute("inert"));
    }
    d.window.close();
  }
});

test("Vercel preview uses a fixed branch callback and separate account storage", async (t) => {
  const env = process.env;
  t.after(() => { process.env = env; });
  process.env = { ...env, VERCEL_ENV: "preview", VERCEL_BRANCH_URL: "studio.vercel.app" };
  const preview = await import("../lib/accounts.js?branch");
  assert.equal(preview.callback, "https://studio.vercel.app/api/auth/callback/github");
  assert.throws(() => preview.checkWrite({ headers: { ...headers, origin: "https://designtaste.wtf" } }));
  process.env.VERCEL_ENV = "production";
  const production = await import("../lib/accounts.js?production");
  assert.equal(production.origin, "https://designtaste.wtf");
  assert.equal(production.accountKey("24"), "dt:user:24");
  assert.notEqual(preview.accountKey("24"), production.accountKey("24"));
  assert.notEqual(preview.sessionKey("same"), production.sessionKey("same"));
});

test("browser saves require review and merge once without voting or clearing local data", async () => {
  const script = readFileSync(new URL("../apps/gallery/account.js", import.meta.url), "utf8");
  const a = initial(github);
  a.likes = ["linear", "cursor"];
  const sites = ["linear", "cursor", "subframe"].map((id) => ({ id, name: id }));
  const raw = JSON.stringify(["subframe", "subframe", "cursor", "gone", 9]);
  const tick = () => new Promise((resolve) => setImmediate(resolve));
  for (const guestView of [true, false]) {
    const d = new JSDOM(info("account"), {
      runScripts: "outside-only",
      url: origin + "/account/" + (guestView ? "?profile=24" : "#browser-saves"),
    });
    const { document: doc, localStorage: storage } = d.window;
    doc.cookie = "__Host-member=1; Secure; Path=/";
    storage.setItem("designtaste:saved", raw);
    let posts = 0;
    a.public = guestView;
    d.window.fetch = async (url, options) => {
      if (url.includes("account-sites")) return Response.json(sites);
      if (options?.method === "POST") {
        if (++posts === 1) return Response.json({ message: "Retry" }, { status: 503 });
        update(a, JSON.parse(options.body));
      }
      return Response.json(url.includes("?profile") ? visible(a) : a);
    };
    try {
      d.window.eval(script);
      await tick();
      assert.equal(posts, 0);
      const panel = doc.querySelector("#browser-saves");
      if (guestView) {
        assert.equal(panel, null);
        continue;
      }
      assert.ok(panel.open);
      assert.match(panel.textContent, /Review 1 browser save/);
      assert.match(panel.textContent, /Only you/);
      const button = panel.querySelector("button");
      button.click();
      await tick();
      assert.equal(button.disabled, false);
      assert.equal(storage.length, 1);
      button.click();
      await tick();
      assert.equal(posts, 2);
      assert.deepEqual(a.likes, ["linear", "cursor", "subframe"]);
      assert.equal(doc.querySelector("#browser-saves"), null);
      doc.querySelector('[data-do="unlike"][data-key="subframe"]').click();
      await tick();
      assert.deepEqual(a.likes, ["linear", "cursor"]);
      assert.equal(doc.querySelector("#browser-saves"), null);
      assert.equal(storage.getItem("designtaste:saved"), raw);
    } finally {
      d.window.close();
    }
  }
});

test("board picker creates and toggles private pins without changing likes or leaving the gallery", async () => {
  const d = new JSDOM('<button class="save-btn" data-save-id="subframe">999</button>', {
    runScripts:"outside-only", url:origin + "/"
  });
  const w=d.window, doc=w.document, a=initial(github);
  const tick=()=>new Promise(resolve=>setImmediate(resolve));
  try {
    doc.cookie="__Host-member=1; Secure; Path=/";
    w.HTMLDialogElement.prototype.showModal=function(){this.open=true};
    w.HTMLDialogElement.prototype.close=function(){this.open=false};
    w.fetch=async (_,options)=>{
      if(options?.body)update(a,JSON.parse(options.body));
      return Response.json(a);
    };
    w.eval(readFileSync(new URL("../apps/gallery/account.js",import.meta.url),"utf8"));
    await tick();
    const picker=doc.querySelector('[aria-controls="dt-picker"]');
    assert.equal(picker.previousElementSibling.textContent,"999");
    picker.click();
    const panel=doc.querySelector("#dt-picker");
    panel.querySelector("input").value="Client <sample>";
    panel.querySelector("form").requestSubmit();
    await tick();
    assert.deepEqual(a.boards[0].ids,["subframe"]);
    assert.equal(panel.querySelector("[data-board]").getAttribute("aria-pressed"),"true");
    panel.querySelector("[data-board]").click();
    await tick();
    assert.deepEqual(a.boards[0].ids,[]);
    assert.deepEqual(a.likes,[]);
    panel.querySelector("[data-close]").click();
    assert.equal(doc.activeElement,picker);
    assert.equal(w.location.pathname,"/");
  } finally {w.close()}
});
