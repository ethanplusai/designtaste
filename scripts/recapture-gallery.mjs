import { readFile, writeFile, rm } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { validateSites, classifyTheme } from "./gallery-catalog.mjs";
import {
  launchCaptureBrowser,
  captureStitchedWebsite,
  captureScrollVideo,
} from "./capture-lib.mjs";

const args = process.argv.slice(2);
const forceAll = args.includes("--all");
const videoMode = args.includes("--video");
const staticMode = args.includes("--static");
const idsIdx = args.indexOf("--ids");
const onlyIds =
  idsIdx > -1 && args[idsIdx + 1]
    ? new Set(
        args[idsIdx + 1]
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
      )
    : null;
const concurrencyIdx = args.indexOf("--concurrency");
const concurrency = Number(
  (concurrencyIdx > -1 && args[concurrencyIdx + 1]) || (videoMode ? 1 : 6),
);
const limitIdx = args.indexOf("--limit");
const limit = limitIdx > -1 ? Number(args[limitIdx + 1]) : Infinity;

const root = fileURLToPath(new URL("../apps/gallery/", import.meta.url));
const catalogPath = join(root, "sites.json");
const sites = JSON.parse(await readFile(catalogPath, "utf8"));

const targets = sites
  .filter((s) => {
    if (onlyIds) return onlyIds.has(s.id);
    if (forceAll) return true;
    const ratio = s.imageDimensions.height / s.imageDimensions.width;
    return ratio < 1.15;
  })
  .slice(0, limit);

console.log(
  `Re-capturing ${targets.length} sites (mode=${videoMode ? "video" : "stitched"}, concurrency=${concurrency})...`,
);

const today = new Date().toISOString().slice(0, 10);
const browser = await launchCaptureBrowser();
let updated = 0;
let keptSingle = 0;
let failed = 0;
const failures = [];

let cursor = 0;
async function worker() {
  while (cursor < targets.length) {
    const site = targets[cursor++];
    const prevRatio = site.imageDimensions.height / site.imageDimensions.width;
    try {
      if (videoMode) {
        const result = await captureScrollVideo(browser, site.url, {
          timeoutMs: 25000,
        });
        const videoRel = `assets/${site.id}.mp4`;
        await writeFile(join(root, site.image), result.buffer);
        await writeFile(join(root, videoRel), result.videoBuffer);
        site.imageDimensions = { width: result.width, height: result.height };
        site.captureSha256 = result.sha256;
        site.theme = await classifyTheme(result.buffer);
        site.video = videoRel;
        site.videoSha256 = result.videoSha256;
        site.capturedAt = today;
        site.viewport = { width: 1440, height: 900 };
        site.captureMethod = result.captureMethod;
        updated++;
        console.log(
          `  [ok:video] ${site.id}: poster ${result.width}×${result.height} + ${(result.videoBytes / 1024).toFixed(0)}KB mp4`,
        );
        continue;
      }

      const result = await captureStitchedWebsite(browser, site.url, {
        maxHeight: 4200,
        timeoutMs: 25000,
      });
      const newRatio = result.height / result.width;
      // Always replace when explicit --ids or --all was passed; otherwise only when taller.
      if (onlyIds || forceAll || newRatio >= Math.max(1.05, prevRatio + 0.2)) {
        await writeFile(join(root, site.image), result.buffer);
        site.imageDimensions = { width: result.width, height: result.height };
        site.captureSha256 = result.sha256;
        site.theme = await classifyTheme(result.buffer);
        if (staticMode && site.video) {
          await rm(join(root, site.video), { force: true }).catch(() => {});
          delete site.video;
          delete site.videoSha256;
        }
        site.capturedAt = today;
        site.viewport = { width: 1440, height: 900 };
        site.captureMethod = result.captureMethod;
        updated++;
        console.log(
          `  [ok] ${site.id}: ${result.width}×${result.height} (${result.slices} slices)`,
        );
      } else {
        keptSingle++;
        console.log(
          `  [single] ${site.id}: page is single-screen (${result.width}×${result.height}), kept existing`,
        );
      }
    } catch (err) {
      failed++;
      failures.push({ id: site.id, url: site.url, error: err.message });
      console.log(`  [skip] ${site.id}: ${err.message}`);
    }
  }
}

try {
  await Promise.all(
    Array.from({ length: Math.min(concurrency, targets.length || 1) }, worker),
  );
} finally {
  await browser.close();
}

await validateSites(sites, root);
await writeFile(catalogPath, JSON.stringify(sites, null, 2) + "\n");

console.log(
  `\nDone: ${updated} upgraded to tall scrollable captures, ${keptSingle} single-screen kept, ${failed} skipped.`,
);
if (failures.length) {
  console.log("Skipped sites:", JSON.stringify(failures, null, 2));
}
