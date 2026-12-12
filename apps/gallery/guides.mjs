import { typefaces } from "./typefaces.mjs";
import { studies } from "./color-data.mjs";
import { paletteHeart } from "./colors.mjs";
const palettes = studies.filter((s) =>
  ["gallery", "slate-workspace", "ink-paper"].includes(s.id),
);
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
 <div class="gd-caption">${g.pair ? names.join(" + ") : g.name}<span aria-hidden="true">↗</span></div></a>`;
      });
    })
    .join("");
}
const wrap = (body, path, heading, description) =>
  shell(`<div class="gd">${body}</div>`, {
    guide: true,
    color: path.startsWith("/palettes/"),
    path,
    title: heading + " — DesignTaste",
    description,
  });
export function guideIndex() {
  const intro =
    "Find free alternatives to familiar typefaces and compare heading and body fonts side by side.";
  return wrap(
    `<div class="gd-label">DesignTaste / Reference library</div><h1>Font guides</h1><p class="gd-intro">${intro}</p>
 <div class="gd-tabs"><a href="/fonts/">Font library ↗</a><a href="#pairings">Jump to pairings ↓</a></div>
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
function contrast(a, b) {
  const lum = (c) =>
    c
      .slice(1)
      .match(/../g)
      .reduce((v, h, i) => {
        const n = parseInt(h, 16) / 255;
        return (
          v +
          [0.2126, 0.7152, 0.0722][i] *
            (n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4)
        );
      }, 0);
  return ((lum(b) + 0.05) / (lum(a) + 0.05)).toFixed(2);
}
const copy = (value, label = "Copy CSS") =>
  `<button type="button" data-clip="${e(value)}">${label}</button>`;
const roles = ["primary", "secondary", "accent", "surface", "border"];
function paletteRow(study, i) {
  const { name, description: note, path } = study;
  const [ink, accent, muted, line, bg] = study.samples.map((s) => s.hex);
  const colors = [ink, muted, accent, bg, line];
  const css =
    ":root {\n" +
    colors.map((c, j) => "  --" + roles[j] + ": " + c + ";").join("\n") +
    "\n}";
  return `<article><div class="gd-sheet" style="--paper:${bg};color:${ink}"><div class="gd-label" style="color:${accent}">Studio Index / 0${i + 1}</div><div class="gd-sample">Selected works</div><div class="gd-body">A collection of objects, printed matter and spatial identities.</div><div class="gd-rule" style="background:${accent}"></div></div><div class="gd-notes"><h2><a href="${path}">${e(name)} ↗</a></h2>${paletteHeart(study, true)}<p>${note}</p><div class="gd-chips">${colors.map((c, j) => `<button data-clip="${c}"><span style="background:${c}"></span>${roles[j]}<br>${c}</button>`).join("")}</div><small>Contrast on surface · Text ${contrast(ink, bg)}:1 · Accent ${contrast(accent, bg)}:1 · Secondary ${contrast(muted, bg)}:1</small>${copy(css)}</div></article>`;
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
function typeRow(g, [a, b, note], i) {
  const unique = [...new Set([a, b])];
  const css =
    unique
      .map((n) => `@import "@fontsource/${faceId(n)}/latin-400.css";`)
      .join("\n") +
    "\n\n" +
    `body { font-family: "${b}", ${fallback(b)}; font-weight: 400; }\nh1 { font-family: "${a}", ${fallback(a)}; font-weight: 400; }`;
  return `<article id="pair-${i + 1}"><div class="gd-type">${poster(unique, i, true)}
 <div class="gd-body" style="font-family:'${b}',${fallback(b)}">${e(examples[g.name])}</div>
 <div class="gd-figures" style="font-family:'${b}',${fallback(b)}">0123456789 &amp; @ % ? !</div></div>
 <div class="gd-notes"><h2>${g.pair ? a + " + " + b : a}</h2>${g.pair ? `<small>Heading · ${a} &nbsp; / &nbsp; Body · ${b}</small>` : ""}<p>${note}</p>
 ${copy(css)}<div class="gd-download">${unique.map((n) => `<a href="https://fontsource.org/fonts/${faceId(n)}">Get ${n} ↗</a> <a href="/fonts/${n === "Geist" ? "OFL" : faceId(n)}.txt">License</a>`).join("<br>")}</div></div></article>`;
}
function fallback(face) {
  return /Mono|Code/.test(face)
    ? "monospace"
    : /Serif|Lora|Gelasio|Merriweather/.test(face)
      ? "serif"
      : "sans-serif";
}
export function guide(g, sites) {
  const ref = g.palette ? null : sites.find((s) => s.id === g.site);
  const tools = `<form class="gd-tools"><label>Sample text<input maxlength="60" placeholder="${e(g.sample)}"></label><label>Size <output>Auto</output><input type="range" min="13" max="96" value="56"></label>${g.name === "MonoLisa" ? '<label><input type="checkbox" checked> Ligatures</label>' : ""}<button type="reset">Reset</button></form>`;
  return wrap(
    `<a class="gd-label" href="${g.palette ? "/colors/" : "/guides/"}">← ${g.palette ? "Color" : "Fonts"}</a>
 <h1>${title(g)}</h1><p class="gd-intro">${g.intro}</p>
 ${g.palette ? "" : tools}
 ${g.palette ? palettes.map(paletteRow).join("") : g.choices.map((choice, i) => typeRow(g, choice, i)).join("")}
 <p class="gd-help">${g.palette ? "For small text, choose a contrast ratio of at least 4.5:1. Use lower-contrast secondary colors for decorative details." : "Posters use regular and bold Latin type. The body samples and CSS use regular weight. For the CSS imports, install the linked Fontsource packages in your project."}</p>
 ${g.palette ? "" : `<aside><div class="gd-label">Layout reference</div><h2><a href="/sites/${ref.id}/">${e(ref.name)} ↗</a></h2><p>${e(ref.observation)}</p></aside>`}
 <a class="gd-all" href="${g.palette ? "/colors/" : "/guides/"}">Browse all ${g.palette ? "palettes" : "font guides"} →</a><div role="status" class="gd-status"></div>`,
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
      return `<div class="palette-card type-card" data-palette="${face.id}" data-search="${e(face.name.toLowerCase())} ${face.id}" data-colors="${face.category}">
 <div class="gd-poster" data-art="${index}" aria-hidden="true"><span class="gd-face" data-preview="${face.id}" data-original="${label}">${label}</span></div>
 <div class="type-caption"><h2>${label}</h2>${paletteHeart(face)}</div>
 <div class="type-sources"><span>${styles[face.category]} · <a href="/specimens/${face.id}.txt">${face.license}</a></span>
 <a href="${e(face.url)}" target="_blank" rel="noopener noreferrer" aria-label="Get font – ${label}">Get font ↗</a></div></div>`;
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
 <input data-sample maxlength="36" aria-label="Preview text" placeholder="Type to preview all fonts"><span role="status">${typefaces.length} fonts</span></div>
 <div class="gd-grid" data-palette-grid>${items}</div><p data-no-likes hidden></p><div role="status" class="gd-status"></div>
 <aside><a class="gd-all" href="/guides/">Alternatives and pairings →</a> <a class="gd-all" href="/fonts.json">Font catalog (JSON) ↗</a></aside></div>`,
    "/fonts/",
    "Font library",
    "Try your own text in " +
      typefaces.length +
      " free fonts. Browse by style, save favorites and get the files.",
  );
}
