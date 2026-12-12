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
    assert.ok(index.querySelector('main a[href^="' + g.path + '"]'));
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
test("posters cover every face and use distinct slots for every shuffle", () => {
  const doc = new JSDOM(guideIndex(), { url: ORIGIN }).window.document;
  const panels = [...doc.querySelectorAll("[data-art]")];
  const expected = guides
    .filter((g) => g.choices)
    .flatMap((g) =>
      g.pair ? g.choices.map(([a, b]) => [a, b]) : [g.choices.map(([a]) => a)],
    );
  assert.deepEqual(
    panels.map((el) =>
      [...el.querySelectorAll("[data-face]")].map((face) => face.textContent),
    ),
    expected,
  );
  for (let offset = 0; offset < 24; offset++)
    assert.equal(
      new Set(panels.map((el) => (Number(el.dataset.art) + offset) % 24)).size,
      panels.length,
    );
  for (const g of guides.filter((g) => g.pair)) {
    const page = new JSDOM(guide(g, sites)).window.document;
    for (const link of doc.querySelectorAll('a[href^="' + g.path + '"]')) {
      assert.ok(page.querySelector(link.hash));
    }
  }
});
