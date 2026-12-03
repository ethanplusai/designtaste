import { existsSync, readdirSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { createHash } from "node:crypto";
import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import sharp from "sharp";
import { chromium } from "playwright-core";

function isPrivateIp(address) {
  const ip = String(address || "").toLowerCase();
  if (!ip) return true;
  if (ip.startsWith("::ffff:")) return isPrivateIp(ip.slice(7));
  if (isIP(ip) === 4) {
    const parts = ip.split(".").map(Number);
    if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n))) return true;
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
    if (a >= 224) return true; // multicast/reserved
    return false;
  }
  if (isIP(ip) === 6) {
    if (ip === "::" || ip === "::1") return true;
    if (/^(fc|fd|fe8|fe9|fea|feb)/i.test(ip)) return true; // ULA / link-local
    return false;
  }
  return true;
}

const hostSafetyCache = new Map();

export async function assertPublicTargetUrl(rawUrl) {
  let u;
  try {
    u = new URL(rawUrl);
  } catch {
    throw new Error(`Invalid URL: ${rawUrl}`);
  }
  if (u.protocol !== "https:" && u.protocol !== "http:") {
    throw new Error(`Disallowed protocol: ${u.protocol}`);
  }
  const host = u.hostname.toLowerCase();
  if (
    !host ||
    host === "localhost" ||
    host.endsWith(".local") ||
    host.endsWith(".internal") ||
    host.endsWith(".localhost") ||
    isIP(host)
  ) {
    throw new Error(`Disallowed private or direct-IP host: ${host}`);
  }
  if (hostSafetyCache.has(host)) {
    if (!hostSafetyCache.get(host)) {
      throw new Error(`Host resolves to private network: ${host}`);
    }
    return u;
  }
  const records = await lookup(host, { all: true, verbatim: true });
  const safe =
    records.length > 0 && records.every((rec) => !isPrivateIp(rec.address));
  hostSafetyCache.set(host, safe);
  if (!safe) {
    throw new Error(`Host resolves to private network: ${host}`);
  }
  return u;
}

export function findChromiumExecutable() {
  if (process.env.CHROME_PATH && existsSync(process.env.CHROME_PATH)) {
    return process.env.CHROME_PATH;
  }

  const cacheDirs = [
    join(homedir(), "Library/Caches/ms-playwright"),
    join(homedir(), ".cache/ms-playwright"),
  ];

  for (const dir of cacheDirs) {
    if (!existsSync(dir)) continue;
    const entries = readdirSync(dir)
      .filter((name) => name.startsWith("chromium-"))
      .sort()
      .reverse();
    for (const entry of entries) {
      const candidates = [
        join(
          dir,
          entry,
          "chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing",
        ),
        join(
          dir,
          entry,
          "chrome-mac/Chromium.app/Contents/MacOS/Chromium",
        ),
        join(dir, entry, "chrome-linux/chrome"),
      ];
      for (const candidate of candidates) {
        if (existsSync(candidate)) return candidate;
      }
    }
  }

  const systemCandidates = [
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/Applications/Chromium.app/Contents/MacOS/Chromium",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
  ];
  for (const candidate of systemCandidates) {
    if (existsSync(candidate)) return candidate;
  }
  return undefined;
}

export async function launchCaptureBrowser() {
  const executablePath = findChromiumExecutable();
  return chromium.launch({
    executablePath,
    headless: true,
    args: [
      "--disable-blink-features=AutomationControlled",
      "--no-sandbox",
      "--disable-dev-shm-usage",
    ],
  });
}

const BLOCKED_TITLE_RE =
  /^(just a moment|attention required|access denied|403 forbidden|404 not found|page not found|verify you are human|security check|ddos-guard|robot check|pardon our interruption)/i;

async function dismissBanners(page) {
  const selectors = [
    'button:has-text("Accept all")',
    'button:has-text("Accept All")',
    'button:has-text("Accept cookies")',
    'button:has-text("Accept")',
    'button:has-text("Allow all")',
    'button:has-text("Got it")',
    'button:has-text("I agree")',
    '[id*="cookie" i] button:has-text("Accept")',
    '[class*="cookie" i] button:has-text("Accept")',
    '[aria-label="Close cookie banner" i]',
    '[aria-label="Dismiss" i]',
  ];
  for (const sel of selectors) {
    try {
      const el = page.locator(sel).first();
      if (await el.isVisible({ timeout: 220 })) {
        await el.click({ timeout: 600 }).catch(() => {});
        await page.waitForTimeout(200);
        break;
      }
    } catch {}
  }
}

export async function captureStitchedWebsite(
  browser,
  url,
  {
    viewportWidth = 1440,
    viewportHeight = 900,
    maxHeight = 4200,
    outputWidth = 1280,
    timeoutMs = 30000,
  } = {},
) {
  await assertPublicTargetUrl(url);

  const context = await browser.newContext({
    viewport: { width: viewportWidth, height: viewportHeight },
    deviceScaleFactor: 1,
    userAgent:
      "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
    locale: "en-US",
  });

  const page = await context.newPage();
  page.setDefaultTimeout(12000);
  page.setDefaultNavigationTimeout(timeoutMs);
  // Block redirects or subresource requests targeting private/loopback networks.
  await page.route("**/*", async (route) => {
    const reqUrl = route.request().url();
    if (reqUrl.startsWith("data:") || reqUrl.startsWith("blob:")) {
      return route.continue().catch(() => {});
    }
    try {
      await assertPublicTargetUrl(reqUrl);
      return route.continue().catch(() => {});
    } catch {
      return route.abort("blockedbyclient").catch(() => {});
    }
  });

  let hardTimer;
  const hardTimeout = new Promise((_, reject) => {
    hardTimer = setTimeout(() => {
      context.close().catch(() => {});
      reject(new Error("Hard capture timeout (45s)"));
    }, 45000);
  });

  const runCapture = async () => {
    let response = null;
    try {
      response = await page.goto(url, {
        waitUntil: "networkidle",
        timeout: timeoutMs,
      });
    } catch {
      response = await page
        .goto(url, { waitUntil: "domcontentloaded", timeout: timeoutMs })
        .catch(() => null);
    }

    const status = response?.status() ?? 0;
    if (status >= 400 && !/404/.test(url)) {
      throw new Error(`HTTP ${status}`);
    }
    // Re-validate final URL after any HTTP/JS redirects so private targets are never captured.
    await assertPublicTargetUrl(page.url());

    await page.waitForTimeout(1100);
    await page
      .evaluate(() => document.fonts?.ready?.catch?.(() => {}))
      .catch(() => {});

    const title = (await page.title().catch(() => "")).trim();
    if (BLOCKED_TITLE_RE.test(title) && !/404/.test(url)) {
      throw new Error(`Blocked or error page ("${title}")`);
    }

    await dismissBanners(page);

    // Warm-up scroll so scroll-triggered animations and lazy images load.
    const initialScrollHeight = await page.evaluate(() =>
      Math.max(
        document.body?.scrollHeight || 0,
        document.documentElement?.scrollHeight || 0,
      ),
    );
    const warmLimit = Math.min(maxHeight, Math.max(viewportHeight, initialScrollHeight));
    for (let y = 500; y < warmLimit; y += 600) {
      await page.evaluate((top) => window.scrollTo({ top, behavior: "instant" }), y);
      await page.waitForTimeout(260);
    }
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
    await page.waitForTimeout(550);

    // Wait briefly for visible images to settle.
    await page
      .evaluate(
        () =>
          Promise.race([
            Promise.all(
              [...document.images]
                .filter((img) => !img.complete && img.offsetParent !== null)
                .slice(0, 20)
                .map(
                  (img) =>
                    new Promise((resolve) => {
                      img.addEventListener("load", resolve, { once: true });
                      img.addEventListener("error", resolve, { once: true });
                    }),
                ),
            ),
            new Promise((resolve) => setTimeout(resolve, 2500)),
          ]),
      )
      .catch(() => {});

    const totalHeight = await page.evaluate(() =>
      Math.max(
        document.body?.scrollHeight || 0,
        document.documentElement?.scrollHeight || 0,
        window.innerHeight,
      ),
    );

    const targetHeight = Math.min(maxHeight, Math.max(viewportHeight, totalHeight));
    const slices = [];

    // First slice at y = 0 keeps the header/hero intact.
    const firstBuf = await page.screenshot({
      type: "png",
      timeout: 10000,
      animations: "allow",
    });
    slices.push({ buf: firstBuf, top: 0, height: viewportHeight, cropTop: 0 });

    if (targetHeight > viewportHeight + 120) {
      // Hide sticky/fixed navs and floating chat widgets for subsequent slices so they don't repeat.
      await page
        .evaluate(() => {
          const hidden = [];
          for (const el of document.querySelectorAll("*")) {
            const style = getComputedStyle(el);
            if (style.position !== "fixed" && style.position !== "sticky") continue;
            const rect = el.getBoundingClientRect();
            if (rect.width === 0 || rect.height === 0) continue;
            const isFullViewportBg =
              rect.height >= window.innerHeight * 0.78 &&
              rect.width >= window.innerWidth * 0.78;
            if (isFullViewportBg) continue;
            if (
              rect.height <= 260 ||
              rect.top <= 160 ||
              rect.bottom >= window.innerHeight - 160
            ) {
              el.dataset.dtHidden = el.style.visibility || "";
              el.style.setProperty("visibility", "hidden", "important");
              hidden.push(el);
            }
          }
          window.__dtHiddenCount = hidden.length;
        })
        .catch(() => {});

      let y = viewportHeight;
      let lastActualY = 0;
      while (y < targetHeight) {
        const remaining = targetHeight - y;
        const desiredScroll = Math.min(y, totalHeight - viewportHeight);
        await page.evaluate(
          (top) => window.scrollTo({ top, behavior: "instant" }),
          desiredScroll,
        );
        await page.waitForTimeout(320);

        const actualY = await page.evaluate(() => Math.round(window.scrollY));
        if (actualY <= lastActualY + 20) break;

        const shot = await page.screenshot({
          type: "png",
          timeout: 10000,
          animations: "allow",
        });
        const expectedTop = slices[slices.length - 1].top + slices[slices.length - 1].height;
        const overlap = Math.max(0, expectedTop - actualY);
        const usableHeight = Math.min(viewportHeight - overlap, remaining);

        if (usableHeight < 40) break;

        slices.push({
          buf: shot,
          top: expectedTop,
          height: usableHeight,
          cropTop: overlap,
        });
        lastActualY = actualY;
        y = expectedTop + usableHeight;
      }
    }

    const sliceMetas = await Promise.all(
      slices.map((s) => sharp(s.buf).metadata()),
    );
    const canvasWidth = Math.min(
      viewportWidth,
      ...sliceMetas.map((m) => m.width || viewportWidth),
    );
    const composites = [];
    let cursorTop = 0;
    for (let idx = 0; idx < slices.length; idx++) {
      const s = slices[idx];
      const sm = sliceMetas[idx];
      const sh = sm.height || viewportHeight;
      const cropTop = Math.min(Math.max(0, Math.round(s.cropTop)), Math.max(0, sh - 1));
      const extractHeight = Math.min(Math.round(s.height), sh - cropTop);
      if (extractHeight < 20) continue;
      const input = await sharp(s.buf)
        .extract({
          left: 0,
          top: cropTop,
          width: canvasWidth,
          height: extractHeight,
        })
        .toBuffer();
      composites.push({ input, top: cursorTop, left: 0 });
      cursorTop += extractHeight;
    }

    const finalRawHeight = Math.max(1, cursorTop);
    const stitchedPng = await sharp({
      create: {
        width: canvasWidth,
        height: finalRawHeight,
        channels: 3,
        background: { r: 11, g: 11, b: 11 },
      },
    })
      .composite(composites)
      .png()
      .toBuffer();

    const stitchedRaw = await sharp(stitchedPng)
      .resize({ width: outputWidth, withoutEnlargement: true })
      .jpeg({ quality: 83, mozjpeg: true })
      .toBuffer();

    const meta = await sharp(stitchedRaw).metadata();
    const stats = await sharp(stitchedRaw).stats();
    const avgStdDev =
      stats.channels.reduce((sum, c) => sum + c.stdev, 0) / stats.channels.length;

    if (avgStdDev < 4.5) {
      throw new Error(`Blank or uniform screenshot (stdev=${avgStdDev.toFixed(1)})`);
    }

    return {
      buffer: stitchedRaw,
      width: meta.width,
      height: meta.height,
      sha256: createHash("sha256").update(stitchedRaw).digest("hex"),
      title,
      captureMethod:
        slices.length > 1
          ? `Stitched full-page capture at ${viewportWidth}px viewport with repeated sticky chrome hidden.`
          : `Single-viewport capture at ${viewportWidth}×${viewportHeight}.`,
      slices: slices.length,
    };
  };

  try {
    return await Promise.race([runCapture(), hardTimeout]);
  } finally {
    clearTimeout(hardTimer);
    await context.close().catch(() => {});
  }
}
