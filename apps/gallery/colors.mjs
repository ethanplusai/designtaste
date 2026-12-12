import { studies } from "./color-data.mjs";
import { shell, escapeHTML as e } from "./render.mjs";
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
function card(study, sites) {
  const site = sites.find((s) => s.id === study.id);
  return `<a href="${study.path}">${art(recipes(study)[study.style][1])}<div class="study-title">${e(site.name)}<span class="study-dots">${study.samples.map((s) => `<i style="background:${s.hex}"></i>`).join("")}</span></div></a>`;
}
export function colorIndex(sites) {
  const description =
    "See how brands use color on the web. Explore sampled palettes and try original gradients made from their colors.";
  return page(
    `<div class="gd-label">DesignTaste / Reference library</div><h1>Color</h1><p class="gd-intro">${description}</p>
 <div class="gd-grid">${studies.map((s) => card(s, sites)).join("")}</div>
 <section><h2>Palette collections</h2><a class="study-collection" href="/palettes/minimal/">Minimal palettes <span>Gallery · Ink &amp; Paper · Slate Workspace ↗</span></a></section>`,
    "/colors/",
    "Brand color palettes and gradients",
    description,
  );
}
export function colorStudy(study, sites) {
  const { id, title, lesson, samples, path, style } = study;
  const site = sites.find((s) => s.id === id);
  const name = e(site.name);
  const css =
    ":root {\n" +
    samples.map((s) => `  --${s.label.toLowerCase()}: ${s.hex};`).join("\n") +
    "\n}";
  const patterns = recipes(study);
  const initial = patterns[style][1];
  const next = studies.indexOf(study) + 1;
  return page(
    `<a class="gd-label" href="/colors/">← Color</a><h1>${name} colors</h1>
 <div class="study-main"><div><div class="study-image"><img width="640" height="400" src="/images/${id}-thumb.jpg" alt="${name} homepage"><i hidden></i></div>
 <a class="study-caption" href="/sites/${id}/">Explore ${name} in the library ↗</a></div>
 <div><h2>${title}</h2><p>${lesson}</p><small>Sampled from the ${site.capturedAt} capture. Values are approximate and may differ from official brand colors.</small></div></div>
 <div class="study-swatches">${samples.map(({ label, hex, x, y }) => `<button data-clip="${hex}" style="--tone:${hex}" data-x="${(100 * x) / site.imageDimensions.width}%" data-y="${(160 * y) / site.imageDimensions.width}%" aria-label="Copy ${label} ${hex}"><b></b>${label}<span>${hex}</span></button>`).join("")}</div>
 <div class="study-actions"><small>Focus a color to locate it on the page. Select it to copy the hex.</small><button data-clip="${e(css)}">Copy palette CSS</button></div>
 <section><h2>Gradient studies</h2><p>Original compositions using the ${name} palette. Copy the CSS to use a gradient without the grain.</p>
 <div class="study-stage">${art(initial)}</div>
 <div class="study-actions"><div class="study-options">${patterns.map(([label, value], i) => `<button type="button" data-pattern="${value}" aria-pressed="${i === style}"><i style="background:${value}"></i>${label}</button>`).join("")}</div>
 <button data-gradient data-clip="background: ${initial};">Copy gradient CSS</button></div></section>
 <section><h2>More palettes</h2><div class="gd-grid">${[0, 1, 2].map((n) => card(studies[(next + n) % studies.length], sites)).join("")}</div></section>`,
    path,
    site.name + " color palette and gradients",
    lesson,
  );
}
