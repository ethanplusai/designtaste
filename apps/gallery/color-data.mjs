// Coordinates in the original gallery captures, in pixels from the top left.
// The regression test checks every swatch against the source before publishing.
export const studies = [
  [
    "raycast",
    "Red in motion",
    "Raycast repeats one bright red across diagonal cuts. Near-black gaps give the cuts a direction. A neutral download button stays distinct from all that movement.",
    "Canvas,Signal,Shadow,Edge,Type",
    "07080a/0/0 e71930/580/235 731022/654/654 313a4b/602/752 ffffff/1047/32",
    0,
  ],
  [
    "stripe",
    "Two temperatures",
    "Stripe puts orange and violet on opposite sides of a white product panel. The violet carries into the primary button, while the warmer color draws attention to a number.",
    "Ink,Violet,Orange,Glow,Paper",
    "10223a/225/191 6357ff/774/743 fc650c/504/722 b7b3ff/252/714 ffffff/705/80",
    1,
  ],
  [
    "playdate",
    "Color as product",
    "Playdate gives the largest patch of yellow to the device itself. The gray field holds the outline of the case, and a tiny violet shop link is easy to find away from the hardware.",
    "Screen,Case,Backdrop,Shop,Type",
    "0b0d0c/280/172 ffc83d/682/193 787f85/0/0 7c25ee/1188/37 ffffff/157/12",
    2,
  ],
  [
    "anthropic",
    "A quiet horizon",
    "Anthropic opens on warm paper and dark type. In the image below, a band of ocean blue cuts across the sand tones. That single change in temperature separates the landscape from the introduction.",
    "Ink,Sand,Ocean,Clay,Paper",
    "141414/894/131 968a7a/80/298 36556a/593/680 a4866a/808/581 faf9f5/0/0",
    3,
  ],
  [
    "pitch",
    "One bright exception",
    "Pitch layers violet screenshots behind a white headline. Moving between light and dark shades of the same hue keeps the collage together. The small lime sign-up control gets a hue of its own.",
    "Canvas,Violet,Banner,Signup,Type",
    "280f62/544/42 734bd0/40/528 c1a0fb/331/10 c2f380/1254/60 ffffff/1104/57",
    4,
  ],
  [
    "supabase",
    "Green as a verb",
    "Supabase repeats green in the second line of the headline and the button just below it. The darker shade works on white, while the brighter mint sits in the logo.",
    "Ink,Action,Mint,Tint,Surface",
    "171717/557/21 02814c/182/370 48ce93/165/75 dcf6e9/413/314 fdfdfd/18/0",
    5,
  ],
  [
    "linear",
    "Depth without hue",
    "Linear uses tiny steps in brightness to separate the application window from the page. Save the strongest contrast for the headline and let the product frame emerge more slowly.",
    "Canvas,Panel,Edge,Muted,Type",
    "08090b/0/0 151618/913/33 36373b/245/441 939499/322/446 ffffff/47/27",
    6,
  ],
  [
    "figma",
    "A frame for many colors",
    "Figma lets the artwork own the electric yellow and sky blue. A white input sits over the collage, with black text and a black button that read clearly as one tool.",
    "Ink,Sky,Lemon,Sage,Surface",
    "000000/1078/15 28b4ff/466/116 f8fb54/458/108 95b9ad/130/724 ffffff/0/0",
    7,
  ],
  [
    "railway",
    "Dusk behind the interface",
    "Railway places a nearly black product window in front of a blue landscape. A muted violet button bridges the illustrated sky and the darker interface without losing the warm clouds at the edges.",
    "Panel,Sky,Action,Cloud,Type",
    "0a090f/136/21 162230/284/96 594082/546/365 876967/15/711 ffffff/131/22",
    8,
  ],
].map(([id, title, lesson, labels, points, style]) => ({
  id,
  title,
  lesson,
  style,
  path: "/colors/brands/" + id + "/",
  samples: points.split(" ").map((p, i) => {
    const [hex, x, y] = p.split("/");
    return {
      hex: "#" + hex.toUpperCase(),
      x: +x,
      y: +y,
      label: labels.split(",")[i],
    };
  }),
}));
