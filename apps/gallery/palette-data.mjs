import nature from "./nature.json" with { type: "json" };

// Each row records a palette ID, content hash, subject, alt and five samples
// in swatch order. Pixel coordinates refer to the decoded 1200px WebP.
export const natureIds = nature.map(([id]) => id);
const scenes = new Map(
  nature.map(([id, hash, subject, alt, points]) => {
    const base = "https://designtaste.wtf/images/nature/" + id + "-" + hash;
    return [
      id,
      {
        subject,
        alt,
        aiGenerated: true,
        url: "https://designtaste.wtf/colors/" + id + "/#nature",
        thumbnailUrl: base + "-thumb.webp",
        imageUrl: base + "-full.webp",
        width: 1200,
        height: 1200,
        points,
      },
    ];
  }),
);
export function natureScene(study) {
  const scene = scenes.get(study.id);
  if (!scene) return null;
  const { points, ...info } = scene;
  return {
    ...info,
    markers: points.map(([part, x, y, sampledHex], i) => ({
      part,
      x,
      y,
      sampledHex,
      paletteHex: study.samples[i].hex,
    })),
  };
}

// Feather each light into the next layer with CSS stops, so the copied
// background works without a filter, extra element or raster asset.
export function recipes(study) {
  const [ink, accent, support, mid, paper] = study.samples.map((s) => s.hex);
  const light = (position, tone) =>
    `radial-gradient(ellipse ${position},${tone},${tone}99 36%,${tone}25 70%,transparent)`;
  return [
    [
      "Bloom",
      [
        light("71% 86% at 66% 95%", accent),
        light("71% 62% at 22% 68%", support),
        `linear-gradient(155deg,${ink} 22%,${mid} 78%,${paper})`,
      ],
    ],
    [
      "Mist",
      [
        light("87% 62% at 93% 75%", support),
        light("88% 104% at 0% 14%", accent),
        `linear-gradient(168deg,${ink},${mid} 51%,${paper} 93%)`,
      ],
    ],
    [
      "Halo",
      [
        `radial-gradient(ellipse 94% 130% at 14% 111%,${ink} 27%,${support} 50%,${accent} 65%,${mid} 76%,${ink} 103%)`,
      ],
    ],
    [
      "Dawn",
      [
        light("66% 37% at 75% 76%", paper),
        `radial-gradient(ellipse 117% 92% at 38% 124%,${ink} 23%,${accent} 49%,${mid} 67%,${support} 87%,${ink} 114%)`,
      ],
    ],
    [
      "Veil",
      [
        light("51% 127% at 81% 3%", mid),
        light("41% 98% at 28% 100%", accent),
        `linear-gradient(112deg,${support},${ink} 47%,${accent})`,
      ],
    ],
    [
      "Tide",
      [
        light("75% 61% at 3% 104%", mid),
        light("76% 84% at 96% 6%", ink),
        `linear-gradient(147deg,${ink} 11%,${support} 36%,${accent} 55%,${support} 70%,${ink} 91%)`,
      ],
    ],
    [
      "Silk",
      [
        light("80% 65% at 86% 106%", support),
        `linear-gradient(151deg,${ink} 10%,${mid} 33%,${paper} 41%,${accent} 55%,${ink} 80%)`,
      ],
    ],
    [
      "Drift",
      [
        light("74% 87% at 2% 5%", paper),
        light("68% 69% at 95% 85%", accent),
        light("67% 62% at 15% 92%", support),
        `linear-gradient(45deg,${mid},${ink} 75%)`,
      ],
    ],
    [
      "Dusk",
      [
        light("80% 52% at 39% 111%", accent),
        light("58% 51% at 96% 73%", mid),
        `linear-gradient(12deg,${ink},${support} 43%,${ink} 83%)`,
      ],
    ],
  ].map(([name, layers]) => [name, layers.join(",")]);
}
// Filter on the three expressive swatches, excluding ink and paper.
export const families = [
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
export function family({ hex }) {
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
export function paletteSummary(study) {
  const { id, name, path, samples, style } = study;
  const [pattern, background] = recipes(study)[style];
  return {
    id,
    name,
    url: "https://designtaste.wtf" + path,
    samples,
    colors: [...new Set(samples.slice(1, 4).map(family))],
    pattern,
    background,
    ...(scenes.has(id) ? { nature: natureScene(study) } : {}),
  };
}

export function paletteDetails(study) {
  const { samples, description } = study;
  const ink = samples[0].hex,
    paper = samples[4].hex;
  const css =
    ":root {\n" +
    samples
      .map((s) => "  --" + s.label.toLowerCase() + ": " + s.hex + ";")
      .join("\n") +
    "\n}";
  const contrast = samples.map(({ label, hex }) => {
    const dark = (brightness(hex) + 0.05) / (brightness(ink) + 0.05);
    const light = (brightness(paper) + 0.05) / (brightness(hex) + 0.05);
    return {
      label,
      background: hex,
      text: dark > light ? "Ink" : "Paper",
      foreground: dark > light ? ink : paper,
      ratio: Number(Math.max(dark, light).toFixed(2)),
    };
  });
  const gradients = recipes(study).map(([name, background]) => ({
    name,
    css: "background: " + background + ";",
  }));
  return { ...paletteSummary(study), description, css, contrast, gradients };
}
