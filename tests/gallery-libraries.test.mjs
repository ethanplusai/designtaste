import sharp from "sharp";
import { test } from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import { handleMcpMessage } from "../api/mcp.js";
import { APP_HTML, APP_PANEL } from "../api/mcp-app.js";
import { studies } from "../apps/gallery/color-data.mjs";
import { typefaces } from "../apps/gallery/typefaces.mjs";
import { colorStudy, colorIndex } from "../apps/gallery/colors.mjs";
import { paletteDetails } from "../apps/gallery/palette-data.mjs";

async function rpc(method, params = {}, ctx = { env: {} }) {
  const response = await handleMcpMessage(
    { jsonrpc: "2.0", id: 1, method, params },
    ctx,
  );
  return response.result;
}
async function call(name, args, ctx) {
  const result = await rpc("tools/call", { name, arguments: args }, ctx);
  assert.ok(!result.isError);
  assert.deepEqual(
    JSON.parse(result.content[0].text),
    result.structuredContent,
  );
  return result.structuredContent;
}
test("library tools are discoverable, read-only and support text and visual clients", async () => {
  const { tools } = await rpc("tools/list");
  for (const name of [
    "search_palettes",
    "get_palette",
    "search_fonts",
    "get_font",
  ]) {
    const t = tools.find((t) => t.name === name);
    assert.equal(t.annotations.readOnlyHint, true);
    assert.equal(t._meta.ui.resourceUri, APP_PANEL);
    assert.ok((await rpc("initialize")).instructions.includes(name));
  }
  const summary = JSON.parse(
    (await rpc("resources/read", { uri: "designtaste://catalog/summary" }))
      .contents[0].text,
  );
  assert.equal(summary.fonts.total, typefaces.length);
  assert.equal(summary.palettes.total, studies.length);
});
test("MCP and human palette pages agree on all swatches and smooth gradients", async () => {
  for (const s of studies) {
    const { palette } = await call("get_palette", { id: s.id });
    assert.deepEqual(palette, paletteDetails(s));
    const html = colorStudy(s);
    assert.equal(palette.contrast.length, 5);
    assert.equal(new Set(palette.gradients.map((g) => g.css)).size, 9);
    for (const g of palette.gradients) {
      assert.doesNotMatch(g.css, /repeating-|conic-gradient|url\(/);
      assert.ok(
        html.includes(
          'data-pattern="' + g.css.slice("background: ".length, -1) + '"',
        ),
      );
    }
  }
  const teal = await call("search_palettes", {
    color: "teal",
    query: "08c6c0",
  });
  assert.deepEqual(
    teal.palettes.map((p) => p.id),
    ["lagoon"],
  );
  assert.equal((await call("search_palettes", { query: "LAGOON" })).total, 1);
  assert.equal(
    (await call("search_palettes", { query: "missing-id" })).total,
    0,
  );
});
test("library lookup, pagination, popularity and unavailable rankings", async () => {
  for (const [kind, id] of [
    ["font", "instrument-serif"],
    ["palette", "lagoon"],
  ]) {
    const name = "search_" + kind + "s";
    assert.equal(
      (
        await rpc("tools/call", {
          name: "get_" + kind,
          arguments: { id: "missing" },
        })
      ).isError,
      true,
    );
    const first = await call(name, { limit: 25 });
    const next = await call(name, { offset: 24, limit: 1 });
    assert.equal(first[kind + "s"].length, 24);
    assert.ok(!first[kind + "s"].some((x) => x.id === next[kind + "s"][0].id));
    const env = {
      KV_REST_API_URL: "https://example.test",
      KV_REST_API_TOKEN: "test",
    };
    const popular = await call(
      name,
      { sort: "popular", limit: 1 },
      {
        env,
        fetchImpl: async (_, init) => {
          assert.ok(JSON.parse(init.body)[0][1].includes(kind + "s"));
          return { ok: true, json: async () => [{ result: [id, "15"] }] };
        },
      },
    );
    assert.equal(popular[kind + "s"][0].id, id);
    assert.equal(popular[kind + "s"][0].likes, 15);
    const fallback = await call(
      name,
      { sort: "popular" },
      { env, fetchImpl: async () => ({ ok: false }) },
    );
    assert.equal(fallback.sort, "curated");
    assert.ok(fallback.notice);
  }
  const { font } = await call("get_font", { id: "Instrument Serif" });
  assert.equal(font.install, "npm install @fontsource/instrument-serif");
  assert.ok(font.css.includes(font.importPath));
  assert.ok(font.css.includes("font-weight: 400"));
});
test("MCP app renders palette controls, font previews and installation details", async () => {
  for (const [name, args] of [
    ["get_palette", { id: "lagoon" }],
    ["search_fonts", { query: "inter" }],
    ["get_font", { id: "inter" }],
    ["search_palettes", { color: "teal" }],
  ]) {
    const data = await call(name, args);
    const d = new JSDOM(APP_HTML, {
      runScripts: "dangerously",
      beforeParse(w) {
        w.openai = { toolOutput: data };
      },
    });
    try {
      const doc = d.window.document;
      assert.ok(doc.querySelector(".library-art"));
      if (name === "get_palette") {
        const buttons = doc.querySelectorAll(
          ".library-item .library-row button[aria-pressed]",
        );
        assert.equal(buttons.length, 9);
        buttons[2].click();
        assert.ok(
          doc
            .querySelector("pre")
            .textContent.includes(data.palette.gradients[2].css),
        );
      } else if (name === "get_font")
        assert.ok(
          doc.querySelector("pre").textContent.includes(data.font.install),
        );
      else if (name === "search_fonts") {
        const input = doc.querySelector(
          'input[placeholder="Try your own text"]',
        );
        input.value = "My heading";
        input.oninput();
        assert.equal(
          doc.querySelector(".library-art").textContent,
          "My heading",
        );
      }
    } finally {
      d.window.close();
    }
  }
});
test("Nature is a subset of existing palette IDs with verifiable image samples", async () => {
  const doc = new JSDOM(colorIndex(true)).window.document;
  const cards = [...doc.querySelectorAll("[data-palette]")];
  assert.equal(cards.length, 80);
  assert.equal(new Set(cards.map((c) => c.dataset.palette)).size, cards.length);
  assert.equal(
    doc.querySelector("link[rel=canonical]").href,
    "https://designtaste.wtf/colors/nature/",
  );
  const catalog = studies.map(paletteDetails);
  assert.equal(catalog.filter((p) => p.nature).length, cards.length);
  for (const card of cards) {
    const id = card.dataset.palette;
    const item = catalog.find((p) => p.id === id);
    const scene = item.nature;
    assert.equal(scene.aiGenerated, true);
    assert.equal(scene.url, item.url + "#nature");
    assert.equal(
      card.querySelector("[data-palette-like]").dataset.paletteLike,
      id,
    );
    assert.equal(
      card.querySelector("a").getAttribute("href"),
      "/colors/" + id + "/#nature",
    );
    const src = card.querySelector("img").getAttribute("src");
    assert.equal(src, new URL(scene.thumbnailUrl).pathname);
    assert.equal(
      card.querySelector("img").loading ||
        card.querySelector("img").getAttribute("loading"),
      "lazy",
    );
    const local = (url) =>
      "apps/gallery/nature/" + new URL(url).pathname.split("/").pop();
    assert.equal(
      (await sharp(local(scene.thumbnailUrl)).metadata()).width,
      600,
    );
    const { data, info } = await sharp(local(scene.imageUrl))
      .removeAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });
    assert.equal(info.width, scene.width);
    assert.equal(info.height, scene.height);
    assert.equal(scene.markers.length, 5);
    for (const [i, m] of scene.markers.entries()) {
      assert.equal(m.paletteHex, item.samples[i].hex);
      assert.ok(m.x >= 0 && m.x < info.width && m.y >= 0 && m.y < info.height);
      const k = (m.y * info.width + m.x) * 3;
      assert.equal(
        m.sampledHex,
        "#" +
          data
            .subarray(k, k + 3)
            .toString("hex")
            .toUpperCase(),
      );
    }
  }
});

test("MCP filters and paginates Nature with image references and a usable color map", async () => {
  const first = await call("search_palettes", { nature: true, limit: 24 });
  assert.equal(first.total, 80);
  const results = [...first.palettes];
  for (let offset = 24; offset < first.total; offset += 24) {
    const page = await call("search_palettes", { nature: true, limit: 24, offset });
    assert.equal(page.palettes.length, Math.min(24, first.total - offset));
    results.push(...page.palettes);
  }
  assert.equal(new Set(results.map((p) => p.id)).size, first.total);
  const macaw = await call("search_palettes", { nature: true, query: "scarlet macaw" });
  assert.deepEqual(macaw.palettes.map((p) => p.id), ["match-day"]);
  const ibis = await call("search_palettes", {
    nature: true,
    query: "scarlet ibis",
  });
  assert.deepEqual(ibis.palettes.map((p) => p.id), ["after-hours"]);
  const search = await call("search_palettes", {
    nature: true,
    query: "turtle",
    color: "teal",
  });
  assert.equal(search.total, 1);
  const { palette } = await call("get_palette", { id: "lagoon" });
  assert.deepEqual(palette.nature, search.palettes[0].nature);
  const d = new JSDOM(APP_HTML, {
    runScripts: "dangerously",
    beforeParse(w) {
      w.openai = { toolOutput: search };
    },
  });
  try {
    const doc = d.window.document;
    assert.equal(
      doc.querySelector(".library-art img").src,
      palette.nature.thumbnailUrl,
    );
    assert.match(doc.body.textContent, /AI-generated/);
    assert.match(doc.body.textContent, /Color map/);
  } finally {
    d.window.close();
  }
});

test("font sources distinguish open specimens, fixed images and commercial referrals", async () => {
  for (const id of ["satoshi", "switzer", "pp-neue-montreal", "gt-america"]) {
    const { font } = await call("get_font", { id });
    assert.ok(font.instructions);
    assert.ok(!font.install && !font.css && !font.specimenUrl && !font.package);
    assert.equal(Boolean(font.imageUrl), font.preview === "fixed");
    assert.ok((await call("search_fonts", { query: font.name })).fonts.some(f => f.id === id));
  }
  const { font } = await call("get_font", { id: "commit-mono" });
  assert.equal(font.install, "npm install @fontsource/commit-mono");
});
