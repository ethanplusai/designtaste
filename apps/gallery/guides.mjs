import { typefaces } from "./typefaces.mjs";
import { colorIndex, paletteHeart } from "./colors.mjs";
import { heartIcon, shell, slug, escapeHTML as e } from "./render.mjs";
import { guides } from "./guide-data.mjs";

const heavy = new Set([
  "Inter",
  "Fredoka",
  "Red Hat Text",
  "Reddit Sans",
  "Archivo",
  "Merriweather",
  "Raleway",
  "Oswald",
  "Roboto",
  "Fira Code",
  "League Spartan",
  "Source Sans 3",
  "Albert Sans",
  "PT Sans",
]);
const kind = (g) =>
  g.palette ? "Palettes" : g.pair ? "Font pairings" : "Free alternatives";
const title = (g) =>
  g.palette
    ? g.name
    : g.pair
      ? g.name + " font pairings"
      : "Free alternatives to " + g.name;
const faceId = (name) => slug(name);
const asset = (name, weight) => faceId(name) + "-latin-" + weight + "-normal";
export const faces = [
  ...new Set(
    guides.flatMap((g) => g.choices?.flatMap(([a, b]) => [a, b]) || []),
  ),
].filter((x) => x !== "Geist");
export async function buildFonts(out) {
  const { cp, writeFile } = await import("node:fs/promises");
  const rules = await Promise.all(
    faces.map(async (name) => {
      const dir = "node_modules/@fontsource/" + faceId(name);
      await cp(dir + "/LICENSE", out + "/fonts/" + faceId(name) + ".txt");
      const rules = [];
      for (const weight of heavy.has(name) ? [400, 700] : [400]) {
        const file = asset(name, weight) + ".woff2";
        await cp(dir + "/files/" + file, out + "/fonts/" + file);
        rules.push(
          `@font-face{font-family:"${name}";font-weight:${weight};src:url("/fonts/${file}") format("woff2");font-display:swap}`,
        );
      }
      return rules.join("\n");
    }),
  );
  await writeFile(out + "/guide-fonts.css", rules.join("\n"));
}
// The grid uses one tile per alternative family and one per pairing.
function poster(names, index, editable = false) {
  const labels = names
    .map(
      (name) =>
        `<span class="gd-face${editable ? " gd-sample" : ""}" data-face="${name}" style="font-family:'${name}',${fallback(name)};font-weight:${heavy.has(name) ? 700 : 400};--fit:${Math.min(19, 138 / name.length)}cqw">${name}</span>`,
    )
    .join("");
  return `<div class="gd-poster" data-art="${index}" style="--x:${((index % 18) * 100) / 17}%;--y:${(Math.floor(index / 18) * 100) / 15}%">${labels}</div>`;
}
function tiles(group) {
  let position = 0;
  return guides
    .flatMap((g) => {
      if (g.palette) return [];
      const sets = g.pair
        ? g.choices.map(([a, b]) => [a, b])
        : [g.choices.map(([a]) => a)];
      return sets.map((names, j) => {
        const slot = position++;
        if (kind(g) !== group) return "";
        return `<a href="${g.path}${g.pair ? "#pair-" + (j + 1) : ""}">${poster(names, slot)}
 <div class="gd-caption">${g.pair ? names.join(" + ") : g.name}</div></a>`;
      });
    })
    .join("");
}
const wrap = (body, path, heading, description) =>
  shell(`<div class="gd">${body}</div>`, {
    guide: true,
    path,
    title: heading + " — DesignTaste",
    description,
  });
export function guideIndex() {
  const intro =
    "Find free alternatives to familiar typefaces and compare heading and body fonts side by side.";
  return wrap(
    `<div class="gd-label">DesignTaste / Reference library</div><h1>Font guides</h1><p class="gd-intro">${intro}</p>
 <div class="gd-tabs"><a href="/fonts/">Font library</a><a href="#pairings">Font pairings</a></div>
 ${["Free alternatives", "Font pairings"]
   .map(
     (group) =>
       `<section id="${group === "Font pairings" ? "pairings" : "alternatives"}"><h2>${group}</h2><div class="gd-grid">${tiles(group)}</div></section>`,
   )
   .join("")}`,
    "/guides/",
    "Font alternatives and pairings",
    intro,
  );
}
const examples = {
  Söhne:
    "Studio plan · $24 per month. Invite your team and start a shared project.",
  "Arial Rounded":
    "Freshly baked on Grove Street. Pick up a box of six before noon.",
  Verdana: "2 items · $184.00 · Delivery Thursday, 14 March. Track your order.",
  Whitney: "North Terminal · Gates A12–A18 · Take the elevator to Level 2.",
  Styrene:
    "Objects, furniture and editions. On view at the design museum through July.",
  Georgia:
    "At dawn the tide had turned. A thin line of seaweed curved across the sand, marking the limit of last night’s waves. By the time we reached the rocks the first boats were already out.",
  Neutraface:
    "Architecture and interiors in Copenhagen. Selected projects, 2018–2026.",
  Tungsten: "SATURDAY 19 JULY / EAST STAND / DOORS OPEN AT 18:00",
  Arial:
    "Your next payment is due on 18 April. Update billing details or download an invoice.",
  MonoLisa: "const valid = item.id !== null;",
  "Brandon Grotesque":
    "Small batches of stoneware, thrown and glazed in our coastal workshop.",
  "Source Sans 3":
    "We spent a week with the people who map the changing edge of the city.",
  Urbanist:
    "An open courtyard brings afternoon light into the center of this narrow house.",
  Audiowide: "Version 2.4 / Stereo synthesizer with eight independent voices.",
  "Albert Sans":
    "Three new books on printmaking, photography and the craft of binding.",
};
function fontSource(face, role) {
  const label = e(face.name);
  if (face.preview === "foundry") {
    return `<div class="type-caption"><h2><a class="foundry-link" href="${e(face.url)}" target="_blank" rel="noopener noreferrer">${label}</a></h2>${paletteHeart(face)}</div>
    <div class="type-sources"><span>${role} · Commercial</span><a href="${e(face.url)}" target="_blank" rel="noopener noreferrer">View family</a></div>`;
  }
  return `<div class="type-caption"><h2>${label}</h2>${paletteHeart(face)}</div>
    <div class="type-sources"><span>${role ? role + " · " : ""}<a href="${face.preview ? e(face.licenseUrl) : `/specimens/${face.id}.txt`}">${face.license}</a></span>
    <a href="${e(face.url)}" target="_blank" rel="noopener noreferrer" aria-label="Get font – ${label}">Get font</a></div>`;
}
function typeRow(g, [a, b, note], i) {
  const unique = [...new Set([a, b])];
  const css =
    unique
      .map((n) => `@import "@fontsource/${faceId(n)}/latin-400.css";`)
      .join("\n") +
    "\n\n" +
    `body { font-family: "${b}", ${fallback(b)}; font-weight: 400; }\nh1 { font-family: "${a}", ${fallback(a)}; font-weight: 400; }`;
  return `<article class="gd-type type-card" id="pair-${i + 1}">
    ${poster(unique, i, true)}
    ${unique
      .map((name, index) =>
        fontSource(
          typefaces.find((f) => f.name === name),
          g.pair ? (index ? "Body" : "Heading") : "",
        ),
      )
      .join("")}
    <div class="gd-specimen" style="font-family:'${b}',${fallback(b)}">
      <div>${e(examples[g.name])}</div>
      <div class="gd-figures">0123456789 &amp; @ % ? !</div>
    </div>
    <p>${e(note)}</p>
    <button type="button" data-clip="${e(css)}">Copy CSS</button>
  </article>`;
}
function fallback(face) {
  return /Mono|Code/.test(face)
    ? "monospace"
    : /Serif|Lora|Gelasio|Merriweather/.test(face)
      ? "serif"
      : "sans-serif";
}
export function guide(g) {
  if (g.palette) return colorIndex(false, g);
  const tools = `<form class="gd-tools"><label>Sample text<input maxlength="60" placeholder="${e(g.sample)}"></label><label>Size <output>Auto</output><input type="range" min="13" max="96" value="56"></label>${g.name === "MonoLisa" ? '<label><input type="checkbox" checked> Ligatures</label>' : ""}<button type="reset">Reset</button></form>`;
  return wrap(
    `<div class="gd-label">DesignTaste / <a href="/guides/">Font guides</a></div>
 <h1>${title(g)}</h1><p class="gd-intro">${g.intro}</p>
 ${tools}
 <div class="gd-grid guide-comparison" data-type-library>${g.choices.map((choice, i) => typeRow(g, choice, i)).join("")}</div>
 <p class="gd-help">Install the linked Fontsource packages before using the CSS. The posters show regular and bold weights. The CSS uses regular weight.</p>
 <aside class="gd-tabs"><a href="/fonts/">Font library</a><a href="/guides/#alternatives">Free alternatives</a><a href="/guides/#pairings">Font pairings</a></aside><div role="status" class="gd-status"></div>`,
    g.path,
    title(g),
    g.intro,
  );
}
export function fontDirectory() {
  const styles = {
    "sans-serif": "Sans serif",
    serif: "Serif",
    display: "Display",
    handwriting: "Handwriting",
    monospace: "Monospace",
  };
  const items = typefaces
    .map((face, index) => {
      const label = e(face.name);
      return `<div class="palette-card type-card" data-palette="${face.id}" data-access="${face.preview || "open"}" data-search="${e(face.name.toLowerCase())} ${face.id}" data-colors="${face.category}">
 ${face.preview === "foundry"
    ? ""
    : `<div class="gd-poster" data-art="${index}" aria-hidden="true">${face.preview === "fixed"
        ? `<img class="fixed-name" loading="lazy" src="/specimens/${face.id}.webp" alt="">`
        : `<span class="gd-face" data-preview="${face.id}" data-original="${label}">${label}</span>`}</div>`}
 ${fontSource(face, styles[face.category])}</div>`;
    })
    .join("");
  return wrap(
    `<div data-type-library><div class="gd-label">DesignTaste / Reference library</div><h1>Fonts</h1>
 <div class="palette-filter"><button aria-pressed="true" data-view="popular">Most liked</button><button aria-pressed="false" data-view="liked">${heartIcon} Liked</button></div>
 <div class="palette-find"><input type="search" aria-label="Search fonts" placeholder="Search fonts"><select aria-label="Font style"><option value="">All styles</option>${Object.entries(
   styles,
 )
   .map(([id, label]) => `<option value="${id}">${label}</option>`)
   .join("")}</select>
 <select data-access-filter aria-label="Font access"><option value="">All sources</option><option value="open">Open source</option><option value="fixed">Fontshare</option><option value="foundry">Commercial</option></select>
 <input data-sample maxlength="36" aria-label="Preview text" placeholder="Try open-source fonts"><span role="status">${typefaces.length} fonts</span></div>
 <div class="gd-grid" data-palette-grid>${items}</div><p data-no-likes hidden></p><div role="status" class="gd-status"></div>
 <aside><a class="gd-all" href="/guides/">Alternatives and pairings</a> <a class="gd-all" href="/fonts.json">Font catalog (JSON)</a></aside></div>`,
    "/fonts/",
    "Font library",
    "Explore " +
      typefaces.length +
      " typefaces. Browse by style, save favorites and find official sources.",
  );
}
