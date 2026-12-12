import { shell, slug, escapeHTML as e } from "./render.mjs";
import { guides, palettes } from "./guide-data.mjs";

const papers = [
  "#c3c7ff",
  "#f3c8a9",
  "#cbdfb3",
  "#f8dfa0",
  "#f3b9d0",
  "#bce2df",
];
const number = (i) => String(i + 1).padStart(2, "0");
const kind = (g) =>
  g.palette ? "Palettes" : g.pair ? "Font pairings" : "Free alternatives";
const title = (g) =>
  g.palette
    ? g.name
    : g.pair
      ? g.name + " font pairings"
      : "Free alternatives to " + g.name;
const faceId = (name) => slug(name);
const asset = (name) => faceId(name) + "-latin-400-normal";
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
      await cp(
        dir + "/files/" + asset(name) + ".woff2",
        out + "/fonts/" + asset(name) + ".woff2",
      );
      await cp(dir + "/LICENSE", out + "/fonts/" + faceId(name) + ".txt");
      return `@font-face{font-family:"${name}";font-weight:400;src:url("/fonts/${asset(name)}.woff2") format("woff2");font-display:swap}`;
    }),
  );
  await writeFile(out + "/guide-fonts.css", rules.join("\n"));
}
function print(i) {
  return `<svg class="gd-print" aria-hidden="true" viewBox="-100 -100 200 200" fill="none" stroke="currentColor" stroke-width="1.2">${Array.from({ length: 26 }, (_, n) => `<ellipse rx="${92 - n * 0.7}" ry="${26 + (i % 4) * 8}" transform="rotate(${n * (4 + (i % 6))})"/>`).join("")}</svg>`;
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
    "Try free typefaces, compare heading and body combinations, and copy color palettes for your next project.";
  return wrap(
    `<div class="gd-label">DesignTaste / Reference library</div><h1>Type &amp; color</h1><p class="gd-intro">${intro}</p>
 ${["Free alternatives", "Font pairings", "Palettes"]
   .map(
     (group) =>
       `<section><h2>${group}</h2><div class="gd-grid">${guides
         .map((g, i) =>
           kind(g) !== group
             ? ""
             : `<a href="${g.path}"><div class="gd-tile" style="--paper:${papers[i % 6]}">${
                 g.palette
                   ? palettes[0]
                       .slice(1, 5)
                       .map((c) => `<span style="background:${c}"></span>`)
                       .join("")
                   : `<b style="font-family:'${g.choices[0][0]}'">Aa</b>${print(i)}`
               }</div><div class="gd-caption">${g.name}<span aria-hidden="true">↗</span></div><small>${g.palette ? "Gallery, Ink &amp; Paper, Slate Workspace" : g.pair ? "With " + g.choices.map(([a, b]) => (a === g.name ? b : a)).join(", ") : g.choices.map(([a]) => a).join(", ")}</small></a>`,
         )
         .join("")}</div></section>`,
   )
   .join("")}`,
    "/guides/",
    "Type & color guides",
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
const roles = ["primary", "secondary", "accent", "surface", "text"];
function paletteRow([name, ink, muted, accent, bg, note], i) {
  const colors = [ink, muted, accent, bg, ink];
  const css =
    ":root {\n" +
    colors.map((c, j) => "  --" + roles[j] + ": " + c + ";").join("\n") +
    "\n}";
  return `<article><div class="gd-sheet" style="--paper:${bg};color:${ink}"><div class="gd-label" style="color:${accent}">Studio Index / 0${i + 1}</div><div class="gd-sample">Selected works</div><div class="gd-body">A collection of objects, printed matter and spatial identities.</div><div class="gd-rule" style="background:${accent}"></div></div><div class="gd-notes"><h2>${e(name)}</h2><p>${note}</p><div class="gd-chips">${colors.map((c, j) => `<button data-clip="${c}"><span style="background:${c}"></span>${roles[j]}<br>${c}</button>`).join("")}</div><small>Contrast on surface · Text ${contrast(ink, bg)}:1 · Accent ${contrast(accent, bg)}:1 · Secondary ${contrast(muted, bg)}:1</small>${copy(css)}</div></article>`;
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
  return `<article><div class="gd-sheet" style="--paper:${papers[(guides.indexOf(g) + i) % 6]}"><div class="gd-label">Specimen / ${number(i)}</div>
 <div class="gd-sample" style="font-family:'${a}',${fallback(a)}">${e(g.sample)}</div>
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
  const ref = sites.find((s) => s.id === g.site);
  const tools = `<form class="gd-tools"><label>Sample text<input maxlength="60" value="${e(g.sample)}"></label><label>Size <output>Auto</output><input type="range" min="13" max="96" value="56"></label>${g.name === "MonoLisa" ? '<label><input type="checkbox" checked> Ligatures</label>' : ""}<button type="reset">Reset</button></form>`;
  return wrap(
    `<a class="gd-label" href="/guides/">← Type &amp; color</a>
 <h1>${title(g)}</h1><p class="gd-intro">${g.intro}</p>
 ${g.palette ? "" : tools}
 ${g.palette ? palettes.map(paletteRow).join("") : g.choices.map((choice, i) => typeRow(g, choice, i)).join("")}
 <p class="gd-help">${g.palette ? "For small text, choose a contrast ratio of at least 4.5:1. Use lower-contrast secondary colors for decorative details." : "Samples use regular weight and Latin characters. For the CSS imports, install the linked Fontsource packages in your project."}</p>
 <aside><div class="gd-label">Layout reference</div><h2><a href="/sites/${ref.id}/">${e(ref.name)} ↗</a></h2><p>${e(ref.observation)}</p></aside>
 <a class="gd-all" href="/guides/">Browse all type &amp; color guides →</a><div role="status" class="gd-status"></div>`,
    g.path,
    title(g),
    g.intro,
  );
}
