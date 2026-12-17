import { readFileSync, realpathSync, statSync } from "node:fs";
import { resolve, sep } from "node:path";
import { createHash } from "node:crypto";
import sharp from "sharp";
export const CATEGORIES = [
  "AI tools",
  "Design tools",
  "Developer tools",
  "SaaS",
  "Product",
  "Portfolio",
  "Experimental",
  "404 pages",
];
export const THEMES = ["light", "dark"];

function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)] ?? 0;
}

// Theme is read from the screenshot, not from hand-written tags. The page
// background is the flat frame around the hero (nav and gutters). A decisive
// frame wins over photography in the middle; otherwise the whole hero is used.
export async function classifyTheme(input) {
  const source = sharp(input, { limitInputPixels: 40000000 });
  const meta = await source.metadata();
  if (!meta.width || !meta.height) throw Error("Screenshot could not be read.");
  const cropH = Math.min(780, meta.height);
  const { data, info } = await sharp(input, { limitInputPixels: 40000000 })
    .extract({ left: 0, top: 0, width: meta.width, height: cropH })
    .resize(100, 64, { fit: "fill" })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const width = info.width;
  const height = info.height;
  const channels = info.channels;
  const frame = [];
  const all = [];
  for (let y = 0; y < height; y += 2) {
    for (let x = 0; x < width; x += 2) {
      const i = (y * width + x) * channels;
      const luminance =
        0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
      all.push(luminance);
      if (
        y < height * 0.16 ||
        y > height * 0.88 ||
        x < width * 0.07 ||
        x > width * 0.93
      ) {
        frame.push(luminance);
      }
    }
  }
  const frameMedian = median(frame);
  const heroMedian = median(all);
  const chosen =
    frameMedian < 105 || frameMedian > 165 ? frameMedian : heroMedian;
  return chosen < 128 ? "dark" : "light";
}
export function safeWebsite(value) {
  let u;
  try {
    u = new URL(value);
  } catch {
    throw Error("Use a full HTTPS website URL.");
  }
  if (
    u.protocol !== "https:" ||
    u.username ||
    u.password ||
    u.port ||
    u.hostname === "localhost" ||
    u.hostname.endsWith(".local") ||
    !u.hostname.includes(".") ||
    /^\d+\.\d+\.\d+\.\d+$/.test(u.hostname) ||
    u.hostname.includes(":")
  )
    throw Error(
      "Use a public HTTPS URL without credentials, ports, or IP addresses.",
    );
  return u;
}
export async function validateSites(sites, root) {
  if (!Array.isArray(sites) || !sites.length)
    throw Error("The catalog must contain websites.");
  const ids = new Set(),
    urls = new Set();
  for (const s of sites) {
    if (!s || typeof s !== "object") throw Error("Invalid entry.");
    if (
      typeof s.id !== "string" ||
      !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(s.id) ||
      s.id.length > 80 ||
      ids.has(s.id)
    )
      throw Error(`Invalid or duplicate id: ${s.id}`);
    ids.add(s.id);
    for (const [key, max] of [
      ["name", 100],
      ["description", 240],
      ["observation", 1200],
      ["credit", 150],
    ])
      if (typeof s[key] !== "string" || !s[key].trim() || s[key].length > max)
        throw Error(`${s.id}: invalid ${key}`);
    const u = safeWebsite(s.url);
    const normalized =
      u.hostname.replace(/^www\./, "") +
      u.pathname.replace(/\/$/, "") +
      u.search;
    if (urls.has(normalized)) throw Error(`${s.id}: duplicate URL`);
    urls.add(normalized);
    if (!CATEGORIES.includes(s.category))
      throw Error(`${s.id}: unknown category`);
    if (s.industry !== undefined && (typeof s.industry !== "string" || !s.industry.trim() || !s.tags?.includes(s.industry)))
      throw Error(`${s.id}: industry must also be a searchable tag`);
    if (!THEMES.includes(s.theme))
      throw Error(`${s.id}: theme must be light or dark`);
    if (
      !Array.isArray(s.tags) ||
      s.tags.length > 8 ||
      !s.tags.every(
        (t) => typeof t === "string" && t.length > 0 && t.length <= 40,
      )
    )
      throw Error(`${s.id}: invalid tags`);
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(s.capturedAt) ||
      !Number.isFinite(Date.parse(s.capturedAt)) ||
      new Date(s.capturedAt).toISOString().slice(0, 10) !== s.capturedAt
    )
      throw Error(`${s.id}: invalid capture date`);
    if (s.discoveredVia) {
      safeWebsite(s.discoveredVia.url);
      if (
        typeof s.discoveredVia.name !== "string" ||
        s.discoveredVia.name.length > 150
      )
        throw Error(`${s.id}: invalid discovery credit`);
    }
    if (!/^assets\/[a-z0-9-]+\.(jpg|jpeg|png|webp)$/.test(s.image))
      throw Error(`${s.id}: use a local raster screenshot`);
    const p = resolve(root, s.image),
      assets = realpathSync(resolve(root, "assets"));
    if (
      !realpathSync(p).startsWith(assets + sep) ||
      statSync(p).size > 3 * 1024 * 1024
    )
      throw Error(`${s.id}: screenshot exceeds bounds`);
    const data = readFileSync(p),
      m = await sharp(data, { limitInputPixels: 40000000 }).metadata();
    if (
      !["jpeg", "png", "webp"].includes(m.format) ||
      m.width < 1000 ||
      m.width > 2400 ||
      m.height < 600 ||
      m.height > 16000
    )
      throw Error(
        `${s.id}: screenshot dimensions must be 1000–2400 wide, 600–16000 high`,
      );
    if (
      s.imageDimensions?.width !== m.width ||
      s.imageDimensions?.height !== m.height
    )
      throw Error(`${s.id}: screenshot dimensions do not match`);
    if (createHash("sha256").update(data).digest("hex") !== s.captureSha256)
      throw Error(`${s.id}: screenshot hash does not match`);
    if ((await classifyTheme(p)) !== s.theme)
      throw Error(`${s.id}: theme does not match the screenshot`);
    if (s.video !== undefined) {
      if (
        typeof s.video !== "string" ||
        !/^assets\/[a-z0-9-]+\.mp4$/.test(s.video)
      )
        throw Error(`${s.id}: use a local mp4 scroll preview`);
      const vp = resolve(root, s.video);
      if (
        !realpathSync(vp).startsWith(assets + sep) ||
        statSync(vp).size > 5 * 1024 * 1024
      )
        throw Error(`${s.id}: video preview exceeds bounds`);
      const vdata = readFileSync(vp);
      if (createHash("sha256").update(vdata).digest("hex") !== s.videoSha256)
        throw Error(`${s.id}: video hash does not match`);
    }
  }
  return sites;
}
