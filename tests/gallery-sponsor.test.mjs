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
function setup(page, data, path = "/", preview = false, draft) {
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
  if (draft) w.sessionStorage.setItem("dt.checkout", JSON.stringify(draft));
  const posts = [];
  w.fetch = async (url, options) => {
    if (url.includes("ethanplus.ai")) {
      if (options.body) posts.push(JSON.parse(options.body));
      return Response.json(
        typeof data === "function" ? data(posts.at(-1), options.body) : data,
      );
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
    const form = doc.querySelector("#sp-form");
    form.elements.namedItem("name").value = "New Studio";
    form.elements.namedItem("url").value = "studio.co";
    form.elements.namedItem("email").value = "e@ethanplus.ai";
    form.dispatchEvent(new d.window.Event("input"));
    assert.equal(doc.querySelector(".art-title").textContent, "New Studio");
    assert.equal(doc.querySelector(".art-host").textContent, "studio.co");
    form.requestSubmit();
    await tick();
    assert.equal(doc.querySelector("#sp-billing").hidden, false);
    assert.equal(doc.querySelector("#sp-payment input"), null);
    doc.querySelector("#sp-billing").requestSubmit();
    await tick();
    const offer = doc.querySelector("#sp-offer");
    assert.equal(offer.hidden, false);
    assert.equal(offer.checkValidity(), false);
    offer.querySelector("input").checked = true;
    offer.requestSubmit();
    await tick();
    assert.match(
      doc.querySelector("#sp-feedback").textContent,
      /Demo bid confirmed/,
    );
    assert.deepEqual(posts, []);
  } finally {
    d.window.close();
  }
});

test("direct checkout passes the card and email, never a bid", async () => {
  const now = Date.now();
  const { d, doc, posts } = setup(
    sponsorPage(),
    {
      open: true,
      now,
      round: {
        id: "r",
        start: now + 600000,
        close: now + 500000,
        next: 20,
        bids: [],
      },
    },
    "/sponsor/",
  );
  try {
    await tick();
    const form = doc.querySelector("#sp-form");
    form.elements.namedItem("name").value = "Studio";
    form.elements.namedItem("url").value = "https://studio.co/track?x=1";
    form.elements.namedItem("email").value = "e@ethanplus.ai";
    form.requestSubmit();
    assert.equal(posts.length, 0);
    form.elements.namedItem("url").value = "studio.co";
    form.dispatchEvent(new d.window.Event("input"));
    form.requestSubmit();
    await tick();
    assert.deepEqual(posts, [
      {
        action: "checkout",
        name: "Studio",
        url: "https://studio.co/",
        email: "e@ethanplus.ai",
      },
    ]);
  } finally {
    d.window.close();
  }
});

test("paid title cards share the composer without using images", async () => {
  const { d, doc } = setup(gallery(sites), {
    campaigns: [{ ...campaign, template: true, image: undefined }],
  });
  try {
    await tick();
    assert.equal(
      doc.querySelector(".sponsor-card .art-title").textContent,
      campaign.name,
    );
    assert.equal(
      doc.querySelector(".sponsor-card .art-host").textContent,
      "example.org",
    );
    assert.equal(doc.querySelector(".sponsor-card img"), null);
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

test("Stripe return verifies email, then waits for approval without bidding", async () => {
  const draft = {
    name: "Studio",
    url: "https://studio.co/",
    session: "cs_test_example",
  };
  const now = Date.now();
  const { d, doc, posts } = setup(
    sponsorPage(),
    (post, body) =>
      body
        ? post.code
          ? { pending: true }
          : { verify: true }
        : {
            open: true,
            now,
            round: {
              id: "r",
              start: now + 600000,
              close: now + 500000,
              next: 20,
              bids: [],
            },
          },
    "/sponsor/?card=saved",
    false,
    draft,
  );
  try {
    await tick();
    assert.deepEqual(posts, [{ action: "finish", session: draft.session }]);
    assert.equal(doc.querySelector("#sp-form").hidden, true);
    assert.equal(doc.querySelector(".art-title").textContent, draft.name);
    const form = doc.querySelector("#sp-confirm");
    form.elements.namedItem("code").value = "a".repeat(24);
    form.requestSubmit();
    await tick();
    assert.equal(posts.length, 2);
    assert.equal(posts[1].action, "finish");
    assert.match(
      doc.querySelector("#sp-result").textContent,
      /No bid or charge/,
    );
    assert.equal(doc.querySelector("#sp-bidder").hidden, true);
    assert.equal(d.window.sessionStorage.getItem("dt.checkout"), null);
  } finally {
    d.window.close();
  }
});

test("inline Stripe setup retries without redirect, verifies server-side and never submits a bid", async () => {
  const now = Date.now();
  const { d, doc, posts } = setup(
    sponsorPage(),
    (post, body) =>
      !body
        ? {
            open: true,
            now,
            round: {
              id: "r",
              start: now + 600000,
              close: now + 500000,
              next: 20,
              bids: [],
            },
          }
        : post.action === "checkout"
          ? {
              session: "cs_test_demo",
              clientSecret: "test_secret_value",
              publishableKey: "pk_test_example",
            }
          : { verify: true },
    "/sponsor/",
  );
  let confirms = 0,
    destroyed = false;
  try {
    await tick();
    d.window.Stripe = () => ({
      initCheckoutElementsSdk: () => ({
        loadActions: async () => ({
          type: "success",
          actions: {
            confirm: async (opts) => {
              assert.equal(opts.redirect, "if_required");
              return ++confirms === 1
                ? { type: "error", error: { message: "Try another card" } }
                : { type: "success" };
            },
          },
        }),
        createPaymentElement: () => ({
          on(event, cb) {
            if (event === "ready") cb();
          },
          mount() {},
          destroy() {
            destroyed = true;
          },
        }),
      }),
    });
    const form = doc.querySelector("#sp-form");
    form.elements.namedItem("name").value = "Studio";
    form.elements.namedItem("url").value = "studio.co";
    form.elements.namedItem("email").value = "e@ethanplus.ai";
    form.requestSubmit();
    await tick();
    assert.ok(
      !JSON.stringify(d.window.sessionStorage).includes("test_secret_value"),
    );
    const billing = doc.querySelector("#sp-billing");
    assert.equal(billing.hidden, false);
    billing.requestSubmit();
    await tick();
    assert.equal(
      doc.querySelector("#sp-feedback").textContent,
      "Try another card",
    );
    assert.equal(posts.length, 1);
    billing.requestSubmit();
    await tick();
    assert.equal(destroyed, true);
    assert.equal(d.window.location.pathname, "/sponsor/");
    assert.equal(doc.querySelector("#sp-confirm").hidden, false);
    assert.deepEqual(
      posts.map((x) => x.action),
      ["checkout", "finish"],
    );
  } finally {
    d.window.close();
  }
});
