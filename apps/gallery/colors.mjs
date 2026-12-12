import {
  natureIds,
  natureScene,
  recipes,
  family,
  families,
  paletteDetails,
} from "./palette-data.mjs";
import { studies } from "./color-data.mjs";
import { heartIcon, shell, escapeHTML as e } from "./render.mjs";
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
function tabs(nature) {
  return `<nav class="color-tabs" aria-label="Palette views"><a href="/colors/" ${nature ? "" : 'aria-current="page"'}>Gradients <span>${studies.length}</span></a><a href="/colors/nature/" ${nature ? 'aria-current="page"' : ""}>Nature <span>${natureIds.length}</span></a></nav>`;
}
function natureCard(study) {
  const scene = natureScene(study);
  const number = String(natureIds.indexOf(study.id) + 1).padStart(2, "0");
  return `<div class="palette-card" data-palette="${study.id}" data-colors="${study.samples.slice(1, 4).map(family).join(" ")}" data-search="${e([study.name, scene.subject, scene.alt, ...study.samples.map((s) => s.hex)].join(" ").toLowerCase())}">
 <a href="${study.path}#nature">
 <div class="nature-cover"><img width="600" height="600" src="${new URL(scene.thumbnailUrl).pathname}" loading="lazy" decoding="async" alt="${e(scene.alt)} (AI-generated)">
 <span class="nature-number">${number} / ${natureIds.length}</span><span class="nature-name">${e(study.name)}</span></div>
 <div class="study-title"><span>${e(scene.subject)}</span><span class="study-dots">${study.samples.map((s) => `<i style="background:${s.hex}"></i>`).join("")}</span></div></a>${paletteHeart(study)}</div>`;
}
function naturePanel(study, scene) {
  return `<div class="nature-panel" hidden>
 <div class="nature-image"><img width="1200" height="1200" data-src="${new URL(scene.imageUrl).pathname}" alt="${e(scene.alt)} (AI-generated)">
 ${scene.markers.map((m, i) => `<button type="button" data-pin="${i}" aria-label="${e(m.part)}, ${m.paletteHex}" style="left:${m.x / 12}%;top:${m.y / 12}%;--swatch:${m.paletteHex}"></button>`).join("")}
 </div>
 <div class="nature-key"><div class="gd-label">AI-generated study</div><h2>${e(scene.subject)}</h2>
 <p>Choose a swatch to see a close match in the scene.</p>
 ${scene.markers.map((m, i) => `<button type="button" data-tone="${i}" data-pixel="${m.sampledHex}"><i style="background:${m.paletteHex}"></i><span>${e(m.part)}</span><code>${m.paletteHex}</code></button>`).join("")}
 <div class="nature-readout" aria-live="polite"></div>
 <button data-nature-copy data-clip="${study.samples[0].hex}">Copy palette color</button></div></div>`;
}
function card(study) {
  return `<div class="palette-card" data-palette="${study.id}" data-colors="${study.samples.slice(1, 4).map(family).join(" ")}" data-search="${e(study.name.toLowerCase())} ${study.samples.map((s) => s.hex.toLowerCase()).join(" ")}"><a href="${study.path}">${art(recipes(study)[study.style][1])}<div class="study-title">${e(study.name)}<span class="study-dots">${study.samples.map((s) => `<i style="background:${s.hex}"></i>`).join("")}</span></div></a>${paletteHeart(study)}</div>`;
}
export function colorIndex(nature = false) {
  const list = nature
    ? natureIds.map((id) => studies.find((s) => s.id === id))
    : studies;
  const description = nature
    ? "Find the five colors in each AI-generated scene."
    : "Explore five-color palettes, try different gradients and copy the CSS for your project.";
  return page(
    `<div class="gd-label">DesignTaste / Reference library</div><h1>${nature ? "Colors inspired by nature" : "Color palettes"}</h1><p class="gd-intro">${description}</p>${tabs(nature)}
 <div class="color-tools"><div class="palette-filter"><button aria-pressed="true" data-view="popular">Most liked</button><button aria-pressed="false" data-view="liked">${heartIcon} Liked</button><a href="/palettes/minimal/">Minimal palettes ↗</a></div>
 <div class="palette-find"><input type="search" placeholder="${nature ? "Scene, name or hex" : "Search by name or hex"}" aria-label="Search palettes" maxlength="60"><select aria-label="Filter by color"><option value="">All colors</option>${families.map((f) => `<option>${f}</option>`).join("")}</select><span role="status">${list.length} palettes</span></div></div>
 <div class="gd-grid" data-palette-grid>${list.map(nature ? natureCard : card).join("")}</div><p data-no-likes hidden>Tap the heart on a palette to keep it here on this browser.</p><aside><a class="gd-all" href="/colors.json">Palette catalog (JSON) ↗</a></aside>`,
    nature ? "/colors/nature/" : "/colors/",
    nature ? "Colors inspired by nature" : "Color palettes and gradients",
    description,
  );
}
export function colorStudy(study) {
  const { name, description, samples, path, style } = study;
  const { css, contrast } = paletteDetails(study);
  const scene = natureScene(study);
  const patterns = recipes(study);
  const initial = patterns[style][1];
  const next = studies.indexOf(study) + 1;
  return page(
    `<a class="gd-label" data-color-back href="/colors/">← Color palettes</a><div class="palette-heading"><h1>${e(name)}</h1>${paletteHeart(study, true)}</div>
 ${scene ? `<nav class="color-tabs" aria-label="Palette preview"><a href="${path}" data-mode="gradient" aria-current="page">Gradients</a><a href="#nature" data-mode="nature">Nature</a></nav>${naturePanel(study, scene)}` : ""}
 <div data-gradient-panel>
 <p class="gd-intro">${description}</p>
 <div class="study-stage">${art(initial)}</div>
 <div class="study-actions"><div class="study-options">${patterns.map(([label, value], i) => `<button type="button" data-pattern="${value}" aria-pressed="${i === style}"><i style="background:${value}"></i>${label}</button>`).join("")}</div>
 <small>Copy the gradient without the grain texture.</small><button data-gradient data-clip="background: ${initial};">Copy gradient CSS</button></div></div>
 <section><h2>Palette</h2>
 <div class="study-swatches">${samples.map(({ label, hex }) => `<button data-clip="${hex}" style="--tone:${hex}" aria-label="Copy ${label} ${hex}"><b></b>${label}<span>${hex}</span></button>`).join("")}</div>
 <div class="study-actions"><small>Select a swatch to copy its hex value.</small><button data-clip="${e(css)}">Copy palette CSS</button></div></section>
 <section><h2>Type contrast</h2><p>Each sample uses the darker or lighter end of the palette for the strongest contrast. Aim for at least 4.5:1 for small text.</p>
 <div class="contrast-grid">${contrast.map(({ text, label, background, foreground, ratio }) => `<div style="background:${background};color:${foreground}"><span>Aa</span>${text} on ${label}<br>${ratio.toFixed(2)}:1</div>`).join("")}</div></section>
 <section><h2>More palettes</h2><div class="gd-grid">${[0, 1, 2].map((n) => card(studies[(next + n) % studies.length])).join("")}</div></section>`,
    path,
    name + " color palette and gradients",
    description,
  );
}
