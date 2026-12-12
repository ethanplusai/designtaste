import { test } from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import { handleMcpMessage } from "../api/mcp.js";
import { APP_HTML, APP_PANEL } from "../api/mcp-app.js";
import { studies } from "../apps/gallery/color-data.mjs";
import { typefaces } from "../apps/gallery/typefaces.mjs";
import { colorStudy } from "../apps/gallery/colors.mjs";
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
