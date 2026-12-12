import { studies } from "./color-data.mjs";
import { heartIcon, shell, escapeHTML as e } from "./render.mjs";
function recipes(study) {
  const [d, a, b, c, w] = study.samples.map((s) => s.hex);
  return [
    [
      "Pleats",
      `repeating-linear-gradient(127deg,${d} 0%,${b} 7%,${a} 12%,${d} 12.4%,${d} 19%)`,
    ],
    [
      "Spectrum",
      `radial-gradient(ellipse 85% 75% at 95% 90%,${b},transparent 87%),radial-gradient(ellipse 95% 75% at 8% 12%,${a},transparent 83%),linear-gradient(155deg,${d},${c} 55%,${w})`,
    ],
    [
      "Orbit",
      `radial-gradient(ellipse 85% 125% at 15% 112%,${d} 42%,${b} 54%,${a} 62%,${a} 70%,${d} 70.4%,${d} 83%,${a} 96%,${d} 96.5%)`,
    ],
    [
      "Horizon",
      `radial-gradient(ellipse 125% 90% at 35% 119%,${d},${b} 70%,${c} 71%,${a} 80%,${w} 100%)`,
    ],
    [
      "Fan",
      `repeating-conic-gradient(from 15deg at 20% 120%,${d},${a} 8deg,${b} 13deg,${d} 13.3deg,${d} 16deg)`,
    ],
    [
      "Wave",
      `repeating-radial-gradient(ellipse 100% 135% at 105% -45%,${d} 0%,${a} 12%,${b} 15%,${c} 16%,${d} 16.4%,${d} 23%)`,
    ],
    [
      "Chrome",
      `linear-gradient(151deg,${d} 10%,${b} 25%,${c} 38%,${w} 42%,${d} 42.4%,${a} 56%,${c} 73%,${d} 74%)`,
    ],
    [
      "Fold",
      `conic-gradient(from 45deg at 63% 52%,${b},${c} 25%,${d} 25%,${a} 50%,${w} 50%,${b} 75%,${d} 75%,${a})`,
    ],
    [
      "Dusk",
      `radial-gradient(ellipse 65% 110% at 50% 120%,${c},transparent 85%),linear-gradient(16deg,${d},${a} 46%,${b} 47%,${d} 90%)`,
    ],
  ];
}
function page(body, path, title, description) {
  return shell(
    `<div class="gd study">${body}<div role="status" class="gd-status"></div></div>`,
    {
      guide: true,
      color: true,
      path,
      title: title + " — DesignTaste",
      description,
    },
  );
}
const art = (gradient) =>
  `<div class="study-art" style="background:${gradient}" aria-hidden="true"></div>`;
export function paletteHeart(study, full = false) {
  return `<button class="palette-heart" type="button" data-palette-like="${study.id}" data-name="${e(study.name)}" aria-pressed="false" aria-label="Like ${e(study.name)}">${heartIcon}${full ? "<span data-like-label>Like</span>" : ""}<span data-like-count>–</span></button>`;
}
// Filter on the three expressive swatches, excluding ink and paper.
const families = [
  "Red",
  "Orange",
  "Yellow",
  "Green",
  "Teal",
  "Blue",
  "Purple",
  "Pink",
  "Neutral",
];
function family({ hex }) {
  const [r, g, b] = hex
    .slice(1)
    .match(/../g)
    .map((h) => parseInt(h, 16));
  const max = Math.max(r, g, b),
    range = max - Math.min(r, g, b);
  if (range < 27) return "Neutral";
  const hue =
    (360 +
      60 *
        (max === r
          ? (g - b) / range
          : max === g
            ? 2 + (b - r) / range
            : 4 + (r - g) / range)) %
    360;
  return (
    families[
      [16, 45, 72, 160, 191, 252, 292, 345].findIndex((end) => hue < end)
    ] ?? "Red"
  );
}
function card(study) {
  return `<div class="palette-card" data-palette="${study.id}" data-colors="${study.samples.slice(1, 4).map(family).join(" ")}" data-search="${e(study.name.toLowerCase())} ${study.samples.map((s) => s.hex.toLowerCase()).join(" ")}"><a href="${study.path}">${art(recipes(study)[study.style][1])}<div class="study-title">${e(study.name)}<span class="study-dots">${study.samples.map((s) => `<i style="background:${s.hex}"></i>`).join("")}</span></div></a>${paletteHeart(study)}</div>`;
}
export function colorIndex() {
  const description =
    "Explore five-color palettes, try different gradients and copy the CSS for your project.";
  return page(
    `<div class="gd-label">DesignTaste / Reference library</div><h1>Color palettes</h1><p class="gd-intro">${description}</p>
 <div class="palette-filter"><button aria-pressed="true" data-view="popular">Most liked</button><button aria-pressed="false" data-view="liked">${heartIcon} Liked</button><a href="/palettes/minimal/">Minimal palettes ↗</a></div>
 <div class="palette-find"><input type="search" placeholder="Search by name or hex" aria-label="Search by palette name or hex" maxlength="60"><select aria-label="Filter by color"><option value="">All colors</option>${families.map((f) => `<option>${f}</option>`).join("")}</select><span role="status">${studies.length} palettes</span></div>
 <div class="gd-grid" data-palette-grid>${studies.map(card).join("")}</div><p data-no-likes hidden>Tap the heart on a palette to keep it here on this browser.</p>`,
    "/colors/",
    "Color palettes and gradients",
    description,
  );
}
function brightness(hex) {
  return hex
    .slice(1)
    .match(/../g)
    .reduce((sum, h, i) => {
      const n = parseInt(h, 16) / 255;
      return (
        sum +
        [0.2126, 0.7152, 0.0722][i] *
          (n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4)
      );
    }, 0);
}
export function colorStudy(study) {
  const { name, description, samples, path, style } = study;
  const css =
    ":root {\n" +
    samples.map((s) => `  --${s.label.toLowerCase()}: ${s.hex};`).join("\n") +
    "\n}";
  const patterns = recipes(study);
  const initial = patterns[style][1];
  const next = studies.indexOf(study) + 1;
  const ink = samples[0].hex,
    paper = samples[4].hex;
  return page(
    `<a class="gd-label" href="/colors/">← Color palettes</a><div class="palette-heading"><h1>${e(name)}</h1>${paletteHeart(study, true)}</div>
 <p class="gd-intro">${description}</p>
 <div class="study-stage">${art(initial)}</div>
 <div class="study-actions"><div class="study-options">${patterns.map(([label, value], i) => `<button type="button" data-pattern="${value}" aria-pressed="${i === style}"><i style="background:${value}"></i>${label}</button>`).join("")}</div>
 <small>Copy the gradient without the grain texture.</small><button data-gradient data-clip="background: ${initial};">Copy gradient CSS</button></div>
 <section><h2>Palette</h2>
 <div class="study-swatches">${samples.map(({ label, hex }) => `<button data-clip="${hex}" style="--tone:${hex}" aria-label="Copy ${label} ${hex}"><b></b>${label}<span>${hex}</span></button>`).join("")}</div>
 <div class="study-actions"><small>Select a swatch to copy its hex value.</small><button data-clip="${e(css)}">Copy palette CSS</button></div></section>
 <section><h2>Type contrast</h2><p>Each sample uses the darker or lighter end of the palette for the strongest contrast. Aim for at least 4.5:1 for small text.</p>
 <div class="contrast-grid">${samples
   .map(({ hex, label }) => {
     const dark = (brightness(hex) + 0.05) / (brightness(ink) + 0.05),
       light = (brightness(paper) + 0.05) / (brightness(hex) + 0.05);
     return `<div style="background:${hex};color:${dark > light ? ink : paper}"><span>Aa</span>${dark > light ? "Ink" : "Paper"} on ${label}<br>${Math.max(dark, light).toFixed(2)}:1</div>`;
   })
   .join("")}</div></section>
 <section><h2>More palettes</h2><div class="gd-grid">${[0, 1, 2].map((n) => card(studies[(next + n) % studies.length])).join("")}</div></section>`,
    path,
    name + " color palette and gradients",
    description,
  );
}
