import { typefaces } from "../apps/gallery/typefaces.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { JSDOM } from "jsdom";
import { guides } from "../apps/gallery/guide-data.mjs";
import { guide, guideIndex } from "../apps/gallery/guides.mjs";
import { ORIGIN, gallery } from "../apps/gallery/render.mjs";
import { studies } from "../apps/gallery/color-data.mjs";
import { colorIndex, colorStudy } from "../apps/gallery/colors.mjs";

import { fontDirectory } from "../apps/gallery/guides.mjs";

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
  assert.ok(home.querySelector('footer a[href="/fonts/"]'));
  assert.equal(
    home.querySelector('header a[href="/fonts/"]').textContent,
    "Fonts",
  );
  assert.equal(home.querySelector('script[src="/guides.js"]'), null);
  for (const g of guides) {
    if (!g.palette)
      assert.ok(index.querySelector('main a[href^="' + g.path + '"]'));
    const doc = new JSDOM(guide(g)).window.document;
    assert.equal(
      doc.querySelector("link[rel=canonical]").href,
      ORIGIN + g.path,
    );
    assert.ok(!doc.querySelector("main").textContent.includes("undefined"));
    if (g.palette) {
      const cards = [
        ...doc.querySelectorAll("[data-palette-grid] .palette-card"),
      ];
      assert.equal(cards.length, 12);
      for (const option of doc.querySelectorAll(
        ".palette-find option:not([value])",
      )) {
        assert.ok(
          doc.querySelector('[data-colors~="' + option.textContent + '"]'),
        );
      }
      assert.equal(
        new Set(cards.map((el) => el.dataset.palette)).size,
        cards.length,
      );
      for (const card of cards) {
        const study = studies.find((s) => s.id === card.dataset.palette);
        const detail = new JSDOM(colorStudy(study)).window.document;
        assert.equal(card.querySelector("a").href, study.path);
        assert.equal(
          card.querySelector("[data-palette-like]").dataset.paletteLike,
          study.id,
        );
        assert.equal(
          card.querySelector(".study-art").getAttribute("style"),
          detail.querySelector(".study-stage .study-art").getAttribute("style"),
        );
        assert.deepEqual(
          [...card.querySelectorAll(".guide-swatches button")].map(
            (el) => el.dataset.clip,
          ),
          study.samples.map((s) => s.hex),
        );
        assert.deepEqual(
          [...card.querySelectorAll(".guide-copy button")].map(
            (el) => el.dataset.clip,
          ),
          [
            detail.querySelector('[data-clip^=":root"]').dataset.clip,
            detail.querySelector("[data-gradient]").dataset.clip,
          ],
        );
      }
    } else {
      const cards = [...doc.querySelectorAll("[data-type-library] article")];
      assert.equal(cards.length, 3);
      for (const card of cards) {
        assert.ok(card.querySelector("button[data-clip]"));
        const samples = card.querySelectorAll(".gd-poster [data-face]");
        assert.equal(samples.length, g.pair ? 2 : 1);
        for (const sample of samples) {
          const face = typefaces.find((f) => f.name === sample.dataset.face);
          assert.ok(
            card.querySelector(
              '[data-palette-like="' + face.id + '"] [data-like-count]',
            ),
          );
          assert.ok(card.querySelector('a[href="' + face.url + '"]'));
          assert.ok(
            card.querySelector('a[href="/specimens/' + face.id + '.txt"]'),
          );
        }
      }
    }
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
  for (let offset = 0; offset < 360; offset++)
    assert.equal(
      new Set(panels.map((el) => (Number(el.dataset.art) + offset) % 360)).size,
      panels.length,
    );
  for (const g of guides.filter((g) => g.pair)) {
    const page = new JSDOM(guide(g)).window.document;
    for (const link of doc.querySelectorAll('a[href^="' + g.path + '"]')) {
      assert.ok(page.querySelector(link.hash));
    }
  }
});
test("font and color directories have separate main menu links", () => {
  const home = new JSDOM(gallery(sites)).window.document;
  assert.ok(home.querySelector('footer a[href="/colors/"]'));
  assert.equal(
    home.querySelector('header a[href="/colors/"]').textContent,
    "Colors",
  );
  const fonts = new JSDOM(guideIndex()).window.document;
  assert.equal(fonts.querySelector('main a[href^="/palettes/"]'), null);
  assert.ok(fonts.querySelector('main a[href="/fonts/"]'));
  const tester = new JSDOM(fontDirectory()).window.document;
  assert.equal(tester.querySelectorAll(".type-card").length, typefaces.length);
  for (const face of typefaces) {
    const entry = tester.querySelector('[data-palette="' + face.id + '"]');
    assert.ok(entry.querySelector("[data-like-count]"));
    assert.ok(entry.querySelector('a[href="' + face.url + '"]'));
    assert.equal(entry.querySelector('a[href^="/sites/"]'), null);
    if (face.preview) {
      assert.ok(!entry.querySelector("[data-preview]"));
      assert.ok(!face.package && !face.importPath);
      if (face.preview === "fixed") {
        assert.equal(entry.querySelector("img").src, new URL(face.imageUrl).pathname);
        assert.equal(readFileSync("apps/gallery/specimens/" + face.id + ".webp").toString("ascii", 8, 12), "WEBP");
      } else assert.ok(entry.querySelector(".foundry-link"));
      continue;
    }
    assert.equal(
      readFileSync("apps/gallery/specimens/" + face.id + ".woff2").toString(
        "ascii",
        0,
        4,
      ),
      "wOF2",
    );
    assert.ok(
      readFileSync("apps/gallery/specimens/" + face.id + ".txt").length > 1000,
    );
  }
  assert.ok(typefaces.length > 250);
  assert.equal(new Set(typefaces.map((f) => f.id)).size, typefaces.length);
  assert.equal(
    new Set(
      [...tester.querySelectorAll("[data-art]")].map(
        (el) => Number(el.dataset.art) % 360,
      ),
    ).size,
    typefaces.filter(face => face.preview !== "foundry").length,
  );
});
import {
  getFavoritesRanking,
  recordFavoriteToggle,
  resetFavoritesState,
} from "../api/favorites.js";
test("palette pages have independent links, gradient presets, hearts and five distinct colors", () => {
  const index = new JSDOM(colorIndex()).window.document;
  assert.equal(index.querySelectorAll("[data-palette]").length, studies.length);
  assert.ok(studies.length >= 120);
  assert.equal(
    new Set(
      studies.map((s) =>
        s.samples
          .map((c) => c.hex)
          .sort()
          .join(),
      ),
    ).size,
    studies.length,
  );
  assert.equal(new Set(studies.map((s) => s.id)).size, studies.length);
  for (const option of index.querySelectorAll(
    ".palette-find option:not([value])",
  )) {
    assert.ok(
      index.querySelector('[data-colors~="' + option.textContent + '"]'),
      option.textContent,
    );
  }
  for (const study of studies) {
    assert.ok(study.samples.every((s) => /^#[0-9A-F]{6}$/.test(s.hex)));
    assert.match(study.path, /^\/colors\/[a-z0-9-]+\/$/);
    assert.equal(new Set(study.samples.map((s) => s.hex)).size, 5);
    assert.ok(index.querySelector('main a[href="' + study.path + '"]'));
    assert.ok(index.querySelector('[data-palette-like="' + study.id + '"]'));
    const doc = new JSDOM(colorStudy(study)).window.document;
    assert.equal(doc.querySelectorAll("[data-pattern]").length, 9);
    assert.ok(doc.querySelector('nav a[href="/colors/"][aria-current="page"]'));
    assert.ok(doc.querySelector(".palette-heading [data-like-count]"));
    assert.equal(doc.querySelectorAll(".study-swatches button").length, 5);
    assert.equal(doc.querySelectorAll("main a[href^='/sites/']").length, 0);
    assert.equal(
      doc.querySelector("link[rel=canonical]").href,
      ORIGIN + study.path,
    );
  }
});
test("palette likes are idempotent, ranked, reversible and isolated from sites", async () => {
  resetFavoritesState();
  const vote = (id, clientKey, action = "add") =>
    recordFavoriteToggle(
      { kind: "palette", id, action },
      { env: {}, clientKey },
    );
  assert.equal((await vote("linear", "1")).status, 400);
  assert.equal(
    (await recordFavoriteToggle({ id: "lagoon", action: "add" }, { env: {} }))
      .status,
    400,
  );
  await vote("lagoon", "a");
  await vote("lagoon", "a");
  await vote("lagoon", "a");
  await vote("oxide", "a");
  const result = await vote("oxide", "b");
  assert.deepEqual(result.body.ranking, ["oxide", "lagoon"]);
  assert.deepEqual(result.body.counts, { oxide: 2, lagoon: 1 });
  assert.deepEqual((await getFavoritesRanking({ env: {} })).body.ranking, []);
  await vote("lagoon", "a", "remove");
  assert.deepEqual(
    (await getFavoritesRanking({ env: {}, palette: true })).body.ranking,
    ["oxide"],
  );
});
test("preview palette writes and reads share a separate key", async () => {
  const calls = [];
  const options = {
    env: {
      VERCEL_ENV: "preview",
      KV_REST_API_URL: "https://example.test",
      KV_REST_API_TOKEN: "test",
    },
    fetchImpl: async (url, init) => {
      calls.push(JSON.parse(init.body)[0]);
      return {
        ok: true,
        json: async () => [{ result: ["lagoon", "23", "unknown", "56"] }],
      };
    },
  };
  const saved = await recordFavoriteToggle(
    { kind: "palette", id: "lagoon", action: "add" },
    options,
  );
  const list = await getFavoritesRanking({ ...options, palette: true });
  assert.deepEqual(saved.body.ranking, ["lagoon"]);
  assert.deepEqual(list.body.ranking, saved.body.ranking);
  assert.deepEqual(list.body.counts, { lagoon: 23 });
  assert.deepEqual(saved.body.counts, list.body.counts);
  assert.ok(calls[1].includes("WITHSCORES"));
  assert.equal(calls[0][0], "EVAL");
  assert.equal(calls[0][4], calls[1][1]);
  assert.match(calls[1][1], /preview-palettes/);
});

test("font likes and counts are independent of sites and palettes", async () => {
  resetFavoritesState();
  const result = await recordFavoriteToggle(
    { kind: "font", id: "inter", action: "add" },
    { env: {} },
  );
  assert.deepEqual(result.body.counts, { inter: 1 });
  assert.deepEqual(
    (await getFavoritesRanking({ font: true, env: {} })).body.counts,
    { inter: 1 },
  );
  assert.deepEqual((await getFavoritesRanking({ env: {} })).body.counts, {});
  assert.deepEqual(
    (await getFavoritesRanking({ env: {}, palette: true })).body.counts,
    {},
  );
});

test("preview website votes cannot change production voter sets or rankings", async () => {
  for (const [target, prefix] of [
    ["production", "designtaste:"],
    ["preview", "designtaste:preview:"],
  ]) {
    const calls = [];
    const options = {
      env: {
        VERCEL_ENV: target,
        KV_REST_API_URL: "https://example.test",
        KV_REST_API_TOKEN: "test",
      },
      fetchImpl: async (_, init) => {
        const commands = JSON.parse(init.body);
        calls.push(...commands);
        return {
          ok: true,
          json: async () =>
            commands.map(([cmd]) => ({
              result: cmd === "ZREVRANGEBYSCORE" ? ["linear", "1"] : 1,
            })),
        };
      },
    };
    const vote = await recordFavoriteToggle(
      { id: "linear", action: "add" },
      options,
    );
    assert.equal(vote.body.count, 1);
    const read = await getFavoritesRanking(options);
    assert.deepEqual(read.body.counts, { linear: 1 });
    assert.deepEqual(
      calls.map(([cmd, key]) => [cmd, key]),
      [
        ["SADD", prefix + "fav:voters:linear"],
        ["SCARD", prefix + "fav:voters:linear"],
        ["ZADD", prefix + "favorites"],
        ["ZREVRANGEBYSCORE", prefix + "favorites"],
      ],
    );
  }
});
