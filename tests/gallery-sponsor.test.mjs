import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { JSDOM } from "jsdom";
import { gallery } from "../apps/gallery/render.mjs";
import { sponsorPage } from "../apps/gallery/sponsor.mjs";
const read = (name) => readFileSync("apps/gallery/" + name, "utf8");
const sites = JSON.parse(read("sites.json")).slice(0, 12);
const tick = () => new Promise((resolve) => setImmediate(resolve));
const campaign = {
  name: "Studio",
  image: "abc",
  url: "https://example.org/",
  start: Date.now() - 10000,
  end: Date.now() + 86400000,
  id: "a",
};
function setup(page, data, path = "/", preview = false) {
  const d = new JSDOM(
    preview ? page : page.replace(" data-sponsor-preview", ""),
    {
      url: "https://designtaste.wtf" + path,
      runScripts: "outside-only",
      pretendToBeVisual: true,
    },
  );
  const w = d.window;
  w.matchMedia = () => ({ matches: false, addEventListener() {} });
  w.IntersectionObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  const posts = [];
  w.fetch = async (url, options) => {
    if (url.includes("ethanplus.ai")) {
      if (options.body) posts.push(JSON.parse(options.body));
      return Response.json(data);
    }
    return Response.json({ ranking: [], counts: {} });
  };
  if (path === "/") w.eval(read("gallery.js"));
  w.eval(read("sponsor.js"));
  return { d, doc: w.document, posts };
}
test("one sponsor in slot five, outside ranking, filtered results and saved lists", async () => {
  const { d, doc } = setup(gallery(sites), { campaigns: [campaign] });
  try {
    await tick();
    const grid = doc.querySelector(".gallery");
    assert.equal(grid.children[4].className, "sponsor-card");
    assert.equal(grid.querySelectorAll(".site-card").length, sites.length);
    assert.equal(grid.querySelectorAll(".sponsor-card").length, 1);
    assert.equal(
      grid.children[4].querySelector("[rel~=sponsored]").href,
      campaign.url,
    );
    assert.equal(grid.children[4].querySelector("[data-save-id]"), null);
    const sort = doc.querySelector("select");
    for (const value of ["az", "popular", "newest", "popular"]) {
      sort.value = value;
      sort.dispatchEvent(new d.window.Event("change"));
      assert.equal(
        grid.querySelectorAll(".sponsor-card").length,
        value === "popular" ? 1 : 0,
      );
    }
    doc.querySelector("[data-saved-filter]").click();
    assert.equal(grid.querySelector(".sponsor-card"), null);
  } finally {
    d.window.close();
  }
});
test("unpaid, expired and unsafe placements never render", async () => {
  const { d, doc } = setup(gallery(sites), {
    campaigns: [
      { ...campaign, end: 0 },
      { ...campaign, start: Date.now() + 20000 },
      { ...campaign, url: "javascript:alert(1)" },
    ],
  });
  try {
    await tick();
    assert.equal(doc.querySelector(".sponsor-card"), null);
  } finally {
    d.window.close();
  }
});
test("private invitation is removed from URL and a bid needs explicit consent", async () => {
  const now = Date.now();
  const { d, doc, posts } = setup(
    sponsorPage(sites),
    {
      open: true,
      now,
      round: {
        id: "r",
        next: 30,
        close: now + 400000,
        start: now + 500000,
        bids: [{ amount: 20, time: now }],
      },
      account: { name: "Buyer", image: "a", card: true, campaigns: [] },
    },
    "/sponsor/#invite=sample",
  );
  try {
    await tick();
    assert.equal(d.window.location.hash, "");
    const form = doc.querySelector("#sp-offer");
    assert.equal(form.hidden, false);
    assert.equal(form.checkValidity(), false);
    form.querySelector("input").checked = true;
    form.requestSubmit();
    await tick();
    assert.deepEqual(posts.at(-1), {
      action: "bid",
      round: "r",
      access: "sample",
      amount: 30,
      consent: true,
    });
  } finally {
    d.window.close();
  }
});

test("PR previews show a sample without opening bidding or contacting payment services", async () => {
  const page = sponsorPage(sites).replace(
    'src="/sponsor.js"',
    'src="/sponsor.js" data-sponsor-preview',
  );
  const { d, doc, posts } = setup(page, {}, "/sponsor/", true);
  try {
    await tick();
    assert.equal(doc.querySelector("#sp-form button").disabled, true);
    assert.match(doc.querySelector("#sp-feedback").textContent, /Preview only/);
    assert.deepEqual(posts, []);
  } finally {
    d.window.close();
  }
});

test("request a code before applying and reset verification when the email changes", async () => {
  const { d, doc, posts } = setup(
    sponsorPage(sites),
    { open: true, now: Date.now() },
    "/sponsor/",
  );
  try {
    await tick();
    const form = doc.querySelector("#sp-form");
    const field = (name) => form.elements.namedItem(name);
    field("name").value = "Test studio";
    field("url").value = "https://ethanplus.ai/";
    field("email").value = "e@ethanplus.ai";
    form.requestSubmit();
    await tick();
    assert.deepEqual(posts, [{ action: "verify", email: "e@ethanplus.ai" }]);
    assert.equal(form.checkValidity(), false);
    field("code").value = "a".repeat(24);
    assert.equal(form.checkValidity(), true);
    field("email").dispatchEvent(new d.window.Event("input"));
    assert.equal(field("code").disabled, true);
    form.requestSubmit();
    await tick();
    field("code").value = "b".repeat(24);
    form.requestSubmit();
    await tick();
    assert.equal(posts.at(-1).action, "apply");
    assert.equal(posts.at(-1).code, "b".repeat(24));
  } finally {
    d.window.close();
  }
});

test("empty slot invites applications only when open and never records an ad click", async () => {
  for (const open of [true, false]) {
    const { d, doc, posts } = setup(gallery(sites), { open, campaigns: [] });
    try {
      await tick();
      const grid = doc.querySelector(".gallery");
      const invite = grid.querySelector(".sponsor-invite");
      if (!open) {
        assert.equal(invite, null);
        continue;
      }
      assert.equal(grid.children[4], invite);
      assert.equal(invite.getAttribute("href"), "/sponsor/");
      assert.match(invite.textContent, /Sponsor this spot/);
      assert.equal(invite.querySelector("img, [rel~=sponsored]"), null);
      invite.addEventListener("click", (e) => e.preventDefault());
      invite.click();
      assert.deepEqual(posts, []);
      doc.querySelector("[data-saved-filter]").click();
      assert.equal(grid.querySelector(".sponsor-card"), null);
    } finally {
      d.window.close();
    }
  }
});
