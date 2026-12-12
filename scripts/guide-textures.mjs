import sharp from "sharp";

// A 18 × 16 sheet of soft light studies. Keep fine grain separate so it stays
// sharp at both thumbnail and specimen sizes. No per-request rendering.
export async function buildTextures(out) {
  const edge = 120,
    width = edge * 18,
    height = edge * 16;
  const pixels = Buffer.alloc(width * height * 3);
  const tones = [
    [
      [3, 8, 22],
      [99, 150, 243],
    ],
    [
      [5, 5, 6],
      [177, 178, 181],
    ],
    [
      [6, 21, 59],
      [48, 116, 251],
    ],
    [
      [6, 9, 16],
      [147, 166, 200],
    ],
    [
      [2, 5, 14],
      [67, 105, 177],
    ],
    [
      [7, 7, 8],
      [203, 206, 212],
    ],
  ];
  const bell = (x) => Math.exp(-x * x);
  for (let i = 0; i < 288; i++) {
    const angle = ((i * 137.508 + 24) * Math.PI) / 180;
    const cosine = Math.cos(angle),
      sine = Math.sin(angle);
    const [dark, light] = tones[i % tones.length];
    for (let y = 0; y < edge; y++)
      for (let x = 0; x < edge; x++) {
        const dx = x / edge - 0.5,
          dy = y / edge - 0.5;
        const u = dx * cosine - dy * sine,
          v = dy * cosine + dx * sine;
        const curve = v + 0.52 * u * u + 0.08 * Math.sin(5 * u + i);
        const radius = Math.hypot(u * 0.85, v + 0.54);
        let glow;
        switch (i % 4) {
          case 0:
            glow =
              bell((curve - 0.35) / 0.16) + 0.48 * bell((curve + 0.41) / 0.23);
            break;
          case 1:
            glow =
              bell((radius - 0.91) / 0.13) +
              0.44 * bell((radius - 0.24) / 0.18);
            break;
          case 2:
            glow =
              bell((v + 0.39) / 0.36) * bell((u - 0.29) / 0.42) +
              0.77 * bell((curve - 0.44) / 0.24);
            break;
          case 3:
            glow =
              0.86 * bell((curve - 0.35) / 0.09) +
              0.54 * bell((curve - 0.08) / 0.14) +
              0.3 * bell((v + 0.5) / 0.25);
            break;
        }
        // Hold back highlights beneath the centered white lettering.
        const intensity =
          Math.min(1, glow) *
          (0.44 + 0.56 * Math.min(1, 20 * dx ** 4 + 28 * dy ** 4));
        const pos =
          ((Math.floor(i / 18) * edge + y) * width + (i % 18) * edge + x) * 3;
        for (let c = 0; c < 3; c++)
          pixels[pos + c] = Math.round(
            dark[c] + (light[c] - dark[c]) * intensity,
          );
      }
  }
  await sharp(pixels, { raw: { width, height, channels: 3 } })
    .webp({ quality: 94 })
    .toFile(out + "/guide-light.webp");
  let seed = 42;
  const grain = Buffer.alloc(160 * 160);
  for (let i = 0; i < grain.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    grain[i] = seed >>> 24;
  }
  await sharp(grain, { raw: { width: 160, height: 160, channels: 1 } })
    .webp({ quality: 86 })
    .toFile(out + "/guide-grain.webp");
}
