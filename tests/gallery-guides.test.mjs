import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { JSDOM } from "jsdom";
import { guides } from "../apps/gallery/guide-data.mjs";
import { guide, guideIndex } from "../apps/gallery/guides.mjs";
import { ORIGIN, gallery } from "../apps/gallery/render.mjs";
const sites = JSON.parse(readFileSync("apps/gallery/sites.json", "utf8"));
test("BrandSweets migration is finite and maps to canonical, linked guides", () => {
  const paths = new Set(guides.map((g) => g.path));
  assert.equal(paths.size, 16);
  const map = readFileSync("docs/brandsweets-redirects.csv", "utf8")
    .trim()
    .split("\n")
    .slice(1);
  assert.deepEqual(
    map,
    Array.from(
      paths,
      (p) => "https://brandsweets.com" + p.slice(0, -1) + "," + ORIGIN + p,
    ),
  );
  const index = new JSDOM(guideIndex()).window.document;
  const home = new JSDOM(gallery(sites)).window.document;
  assert.ok(home.querySelector('footer a[href="/guides/"]'));
  assert.equal(home.querySelector('header a[href="/guides/"]'), null);
  assert.equal(home.querySelector('script[src="/guides.js"]'), null);
  for (const g of guides) {
    assert.ok(index.querySelector('main a[href="' + g.path + '"]'));
    const doc = new JSDOM(guide(g, sites)).window.document;
    assert.equal(
      doc.querySelector("link[rel=canonical]").href,
      ORIGIN + g.path,
    );
    assert.equal(doc.querySelectorAll("article").length, 3);
    assert.equal(doc.querySelectorAll(".gd-notes>button[data-clip]").length, 3);
    assert.ok(!doc.querySelector("main").textContent.includes("undefined"));
    if (g.palette)
      assert.equal(doc.querySelectorAll(".gd-chips button").length, 15);
  }
});
