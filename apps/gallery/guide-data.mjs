// Ordered by editorial preference. The first pair is the default specimen.
const alternatives = [
  [
    "Söhne",
    "sohne",
    "Make it simple",
    "For a product interface, compare the rhythm of the repeated vertical strokes. Check the price and navigation at their actual size before settling on tracking.",
    "linear",
    [
      [
        "Instrument Sans",
        "Start here for a compact product heading. The angled terminals give short words a little tension.",
      ],
      [
        "Inter",
        "Use this for dense controls. Its tall lowercase letters stay distinct when labels shrink.",
      ],
      [
        "Geist",
        "Try this on pricing tables. The straighter curves make labels and numerals feel evenly spaced.",
      ],
    ],
  ],
  [
    "Arial Rounded",
    "arial-rounded",
    "Good company",
    "Round ends soften a label. At display sizes the width of the counters matters just as much, especially in a word with two round letters together.",
    "figma",
    [
      [
        "Fredoka",
        "Wide bowls and a high waist give a short headline a buoyant silhouette.",
      ],
      [
        "M PLUS Rounded 1c",
        "A quieter choice for menus. Try a full sentence to see how the rounded ends sit together.",
      ],
      [
        "Lilita One",
        "Use the heavy strokes for a wordmark or a single callout. Leave generous space around it.",
      ],
    ],
  ],
  [
    "Verdana",
    "verdana",
    "Order 4821",
    "Try a receipt number, a date and a two-line label at 14px. Verdana gives small text unusually generous width, so check where compact replacements wrap.",
    "notion",
    [
      [
        "Open Sans",
        "Open counters keep the lowercase e legible in small utility text.",
      ],
      [
        "Red Hat Text",
        "Rounder, more regular forms bring a geometric feel to a settings screen.",
      ],
      [
        "PT Sans",
        "The narrower proportions buy space in a sidebar. Check the new line endings in longer text.",
      ],
    ],
  ],
  [
    "Whitney",
    "whitney",
    "Arrivals 04",
    "Whitney works across signage and small labels. Test your longest destination name next to a gate number, then reduce the size until the label fits.",
    "stripe",
    [
      [
        "Source Sans 3",
        "A useful starting point for wayfinding. The lowercase letters have clear openings and a steady rhythm.",
      ],
      [
        "Reddit Sans",
        "Soft bends in the strokes give short navigation labels a casual tone.",
      ],
      [
        "Ubuntu",
        "Distinctive curves make a compact heading recognizable. Pair with simpler icons.",
      ],
    ],
  ],
  [
    "Styrene",
    "styrene",
    "Form & field",
    "For a graphic masthead, compare the corners where curves meet straight stems. Use a short line first, then check how the angular details hold up in small text.",
    "figma",
    [
      [
        "Space Grotesk",
        "Squared curves and unexpected details in the lowercase letters reward large sizes.",
      ],
      [
        "Archivo",
        "A sturdy, more compact starting point for a dense grid of titles.",
      ],
      [
        "Montserrat",
        "The broad capitals work well with generous margins on a poster.",
      ],
    ],
  ],
  [
    "Georgia",
    "georgia",
    "The Sunday edit",
    "Set a paragraph at your article width. Watch the space between words and count how many lines you gain or lose when you change the face.",
    "anthropic",
    [
      [
        "Gelasio",
        "Start with this for an existing Georgia layout. Its proportions help preserve familiar line breaks.",
      ],
      [
        "Merriweather",
        "A substantial lowercase and dark strokes help long passages hold their own beside images.",
      ],
      [
        "Lora",
        "Sweeping terminals bring a handwritten quality to an essay title or pull quote.",
      ],
    ],
  ],
  [
    "Neutraface",
    "neutraface",
    "STUDIO EAST",
    "Try wide capitals with a little extra tracking. Compare the height of the A crossbar and the shape of the S before committing to a portfolio masthead.",
    "readymag",
    [
      [
        "Josefin Sans",
        "The low waist of the capitals gives a short name an architectural silhouette.",
      ],
      [
        "Raleway",
        "Fine joins bring more delicacy to a wide title. Give the W room on either side.",
      ],
      [
        "Funnel Display",
        "Curving shoulders give mixed-case project titles a softer edge.",
      ],
    ],
  ],
  [
    "Tungsten",
    "tungsten",
    "FINAL ROUND",
    "Use the same poster width for each condensed face. Compare the openings in R and D and the gap between two consecutive capitals.",
    "pitch",
    [
      [
        "Bebas Neue",
        "Tall, even capitals work for a fixture date and a short headline on the same grid.",
      ],
      [
        "Oswald",
        "Choose this when the poster also needs lowercase names or a mixed-case venue.",
      ],
      [
        "Anton",
        "Heavy vertical strokes turn a short title into a solid block. Allow extra space between lines.",
      ],
    ],
  ],
  [
    "Arial",
    "arial",
    "Account overview",
    "If your layout already fits Arial, start with Arimo. For a visual refresh, compare the other two in a narrow column with a fixed button width.",
    "notion",
    [
      [
        "Arimo",
        "A close fit for familiar document layouts. Check one long paragraph for reflow.",
      ],
      [
        "Inter",
        "A taller lowercase makes interface labels stand out beside icons.",
      ],
      [
        "Roboto",
        "Mechanical curves and compact spacing suit repeated rows of data.",
      ],
    ],
  ],
  [
    "MonoLisa",
    "monolisa",
    "id = O0Il1 => {}",
    "Compare zero with capital O and lowercase l with one. Try 13px with ligatures on, then turn them off to check each operator separately.",
    "cursor",
    [
      [
        "JetBrains Mono",
        "Tall lowercase letters and a dotted zero make identifiers easy to scan.",
      ],
      [
        "Fira Code",
        "Try => and != together. The programming ligatures link neighboring characters into a single sign.",
      ],
      [
        "IBM Plex Mono",
        "A steady baseline and distinctive curved strokes work well in code samples beside prose.",
      ],
    ],
  ],
  [
    "Brandon Grotesque",
    "brandon-grotesque",
    "Made by hand",
    "Compare the roundness of the lowercase and the height of the capitals. A friendly wordmark and a product description often need different levels of detail.",
    "readymag",
    [
      [
        "Josefin Sans",
        "Start with the vintage geometry for a short shop name. Check the small lowercase at mobile sizes.",
      ],
      [
        "League Spartan",
        "Strong circular shapes give a compact headline more weight on the page.",
      ],
      [
        "Montserrat",
        "A practical choice for longer titles that need to keep their geometric character at smaller sizes.",
      ],
    ],
  ],
];
const pairs = [
  [
    "Source Sans 3",
    "Field notes",
    "For an editorial page, let one family carry the navigation and the other set the pace of the article. Compare both directions here.",
    "anthropic",
    [
      [
        "Source Serif 4",
        "Source Sans 3",
        "Serif titles give the story an opening beat. The open sans stays clear in a short summary.",
      ],
      [
        "Source Sans 3",
        "Source Serif 4",
        "Reverse the roles for long essays. Keep section titles plain and give the serif room between lines.",
      ],
      [
        "Space Grotesk",
        "Source Sans 3",
        "For a technical journal, bring angular details into the title and keep the abstract quiet.",
      ],
    ],
  ],
  [
    "Urbanist",
    "Open spaces",
    "Urbanist has circular forms that work at large sizes. A text face with more varied widths helps the eye move through a smaller paragraph.",
    "figma",
    [
      [
        "Urbanist",
        "Source Sans 3",
        "The humanist body softens the geometric title. Try this for an architecture portfolio.",
      ],
      [
        "Urbanist",
        "Lora",
        "A flowing serif creates a slower transition from the title into an interview.",
      ],
      [
        "Urbanist",
        "Open Sans",
        "Use the upright, open lowercase for a compact product description.",
      ],
    ],
  ],
  [
    "Audiowide",
    "Orbit 09",
    "Keep Audiowide to a few words. Its extended shapes need plenty of horizontal space, especially above a small mobile paragraph.",
    "raycast",
    [
      [
        "Audiowide",
        "Inter",
        "A restrained paragraph gives the wide lettering space to carry the identity.",
      ],
      [
        "Audiowide",
        "IBM Plex Mono",
        "Even character widths suit a short release number or a technical specification.",
      ],
      [
        "Audiowide",
        "PT Sans",
        "Compact text beneath the wide title leaves room for details on a narrow screen.",
      ],
    ],
  ],
  [
    "Albert Sans",
    "New editions",
    "Start with Albert Sans in the smaller role. Its even texture leaves space for the more distinctive curves of a serif title.",
    "anthropic",
    [
      [
        "Lora",
        "Albert Sans",
        "The diagonal stress in Lora gives a literary title movement over a steady summary.",
      ],
      [
        "Source Serif 4",
        "Albert Sans",
        "A structured serif heading works well over short catalog descriptions.",
      ],
      [
        "Albert Sans",
        "Merriweather",
        "For a longer read, use Albert Sans to mark sections and let the darker serif carry the story.",
      ],
    ],
  ],
];
export const palettes = [
  [
    "Gallery",
    "#171717",
    "#737373",
    "#c2410c",
    "#ffffff",
    "Keep the canvas white and reserve burnt orange for the single link that opens a project.",
  ],
  [
    "Ink & Paper",
    "#1b1b1b",
    "#6e6e6e",
    "#1e40af",
    "#fcfbf7",
    "Use warm paper for long reading sessions and ink blue for every inline reference.",
  ],
  [
    "Slate Workspace",
    "#0f172a",
    "#64748b",
    "#2563eb",
    "#f8fafc",
    "Cool the background of a busy workspace. Keep labels dark and give the active action a clear blue.",
  ],
];
export const guides = [
  ...alternatives.map(([name, id, sample, intro, site, choices]) => ({
    name,
    sample,
    intro,
    site,
    path: "/fonts/alternatives/" + id + "/",
    choices: choices.map(([face, note]) => [face, face, note]),
  })),
  ...pairs.map(([name, sample, intro, site, choices]) => ({
    name,
    sample,
    intro,
    site,
    choices,
    pair: true,
    path: "/fonts/pairs-with/" + name.toLowerCase().replaceAll(" ", "-") + "/",
  })),
  {
    name: "Minimal color palettes",
    path: "/palettes/minimal/",
    site: "notion",
    palette: true,
    sample: "Selected works",
    intro:
      "Compare the same layout on three quiet backgrounds. Select a swatch to copy its hex value, or take all five CSS variables together.",
  },
];
