// Run locally. The report can contain internal family names and is not part of the public catalog.
import sites from "../apps/gallery/sites.json" with { type: "json" };
import { launchCaptureBrowser, installRequestGuard, assertPublicTargetUrl } from "./capture-lib.mjs";

const ids = new Set(process.argv.slice(2));
const queue = sites.filter(site => !ids.size || ids.has(site.id));
if (ids.size && queue.length !== ids.size) throw new Error("Unknown gallery ID");

// Query glyphs Chrome actually painted. CSS font-family lists often include unused fallbacks.
async function readFonts(page, context) {
  await page.evaluate(() => document.fonts.ready);
  const cdp = await context.newCDPSession(page);
  await cdp.send("DOM.enable");
  await cdp.send("CSS.enable");
  await cdp.send("DOM.getDocument", { depth: 0 });
  const { result } = await cdp.send("Runtime.evaluate", {
    expression: `Array.from(document.querySelectorAll('body *')).filter(el => {
      const box = el.getBoundingClientRect();
      return box.width && box.height && box.top < 6000 && box.bottom > 0 &&
        getComputedStyle(el).visibility === "visible" &&
        Array.from(el.childNodes).some(n => n.nodeType === 3 && /[a-zA-Z]{2}/.test(n.textContent));
    }).slice(0, 120)`,
  });
  const props = await cdp.send("Runtime.getProperties", { objectId: result.objectId, ownProperties: true });
  const names = new Map();
  for (const { value } of props.result) {
    if (value?.subtype !== "node") continue;
    const { nodeId } = await cdp.send("DOM.requestNode", { objectId: value.objectId });
    if (!nodeId) continue;
    const { fonts } = await cdp.send("CSS.getPlatformFontsForNode", { nodeId });
    for (const { familyName, postScriptName, isCustomFont, glyphCount } of fonts) {
      if (glyphCount >= 2) names.set(postScriptName || familyName, { familyName, postScriptName, isCustomFont });
    }
  }
  return [...names.values()];
}

const browser = await launchCaptureBrowser();
async function worker() {
  while (queue.length) {
    const { id, url } = queue.shift();
    const context = await browser.newContext({ serviceWorkers: "block", viewport: { width: 1440, height: 1000 } });
    const timeout = setTimeout(() => context.close().catch(() => {}), 30000);
    try {
      await assertPublicTargetUrl(url);
      const page = await context.newPage();
      await installRequestGuard(page);
      await page.route("**/*", route =>
        ["image", "media"].includes(route.request().resourceType()) ? route.abort() : route.fallback());
      const response = await page.goto(url, { waitUntil: "domcontentloaded", timeout: 18000 });
      if (!response || (!response.ok() && response.status() !== 404)) throw Error("Unavailable");
      await page.waitForTimeout(1000);
      if (/just a moment|access denied|security checkpoint|robot check/i.test(await page.title())) throw Error("Blocked");
      const fonts = await readFonts(page, context);
      console.log(JSON.stringify({ id, fonts, status: fonts.length ? "sampled" : "unresolved" }));
    } catch {
      console.log(JSON.stringify({ id, status: "unresolved", fonts: [] }));
    } finally {
      clearTimeout(timeout);
      await context.close().catch(() => {});
    }
  }
}
try {
  await Promise.all([worker(), worker()]);
} finally {
  await browser.close();
}
