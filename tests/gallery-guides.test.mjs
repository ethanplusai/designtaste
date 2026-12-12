import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { JSDOM } from "jsdom";
import { guides } from "../apps/gallery/guide-data.mjs";
import { guide, guideIndex } from "../apps/gallery/guides.mjs";
import { ORIGIN, gallery } from "../apps/gallery/render.mjs";
import { studies } from "../apps/gallery/color-data.mjs";
import { colorIndex, colorStudy } from "../apps/gallery/colors.mjs";
import { detail } from "../apps/gallery/render.mjs";
import { fontDirectory, faces } from "../apps/gallery/guides.mjs";
import sharp from "sharp";
const sites = JSON.parse(readFileSync("apps/gallery/sites.json", "utf8"));
test("BrandSweets migration is finite and maps to canonical, linked guides", () => {
  const paths = new Set(guides.map((g) => g.path));
  assert.equal(paths.size, 16);
  const map = readFileSync("docs/brandsweets-redirects.csv", "utf8")
    .trim()
    .split("\n")
    .slice(1);
  assert.deepEqual(
    map.slice(0, paths.size),
    Array.from(
      paths,
      (p) => "https://brandsweets.com" + p.slice(0, -1) + "," + ORIGIN + p,
    ),
  );
  const extra = map.slice(paths.size);
  assert.equal(extra.length, 4);
  for (const line of extra) {
    const [source, target] = line.split(",");
    assert.ok(studies.some((study) => target === ORIGIN + study.path));
    assert.equal(
      source
        .replace("brandsweets.com", "designtaste.wtf")
        .replace("railway-app", "railway") + "/",
      target,
    );
  }
  const index = new JSDOM(guideIndex()).window.document;
  const home = new JSDOM(gallery(sites)).window.document;
  assert.ok(home.querySelector('footer a[href="/guides/"]'));
  assert.equal(home.querySelector('header a[href="/guides/"]'), null);
  assert.equal(home.querySelector('script[src="/guides.js"]'), null);
  for (const g of guides) {
    if (!g.palette)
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
test("font and color directories stay separate and out of the main menu", () => {
  const home = new JSDOM(gallery(sites)).window.document;
  assert.ok(home.querySelector('footer a[href="/colors/"]'));
  assert.equal(home.querySelector('header a[href="/colors/"]'), null);
  const fonts = new JSDOM(guideIndex()).window.document;
  assert.equal(fonts.querySelector('main a[href^="/palettes/"]'), null);
  assert.ok(fonts.querySelector('main a[href="/fonts/"]'));
  const tester = new JSDOM(fontDirectory()).window.document;
  assert.equal(
    tester.querySelectorAll("main [data-face]").length,
    faces.length + 1,
  );
});
test("brand studies preserve the sampled pixels and link back to the source capture", async () => {
  const index = new JSDOM(colorIndex(sites)).window.document;
  assert.ok(index.querySelector('main a[href="/palettes/minimal/"]'));
  assert.equal(index.querySelector('main a[href^="/fonts/"]'), null);
  const previews = [...index.querySelectorAll(".study-art")];
  assert.equal(
    new Set(previews.map((el) => el.getAttribute("style"))).size,
    studies.length,
  );
  for (const study of studies) {
    const site = sites.find((s) => s.id === study.id);
    const doc = new JSDOM(colorStudy(study, sites)).window.document;
    assert.ok(index.querySelector('main a[href="' + study.path + '"]'));
    assert.ok(detail(site, sites).includes('href="' + study.path + '"'));
    assert.ok(doc.querySelector('main a[href="/sites/' + site.id + '/"]'));
    assert.equal(doc.querySelectorAll("[data-pattern]").length, 9);
    assert.equal(doc.querySelectorAll("[data-x]").length, 5);
    const width = site.imageDimensions.width;
    const pixels = await sharp("apps/gallery/" + site.image)
      .extract({ top: 0, left: 0, width, height: Math.floor(width * 0.625) })
      .removeAlpha()
      .raw()
      .toBuffer();
    for (const { x, y, hex } of study.samples) {
      const pos = 3 * (x + y * width);
      assert.equal(
        "#" +
          pixels
            .subarray(pos, pos + 3)
            .toString("hex")
            .toUpperCase(),
        hex,
        site.id + " palette needs review",
      );
    }
  }
});
