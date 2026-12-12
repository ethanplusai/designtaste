// Public heading captures, 2026-12-12. Chrome's rendered font metadata
// (CSS.getPlatformFontsForNode) was checked on each listed site.
// First site supplies the screenshot. No third-party font binaries are hosted.
export const typefaces = [
  [
    "domaine-display-narrow",
    "Domaine Display Narrow",
    "resend",
    "https://klim.co.nz/fonts/domaine-display-narrow/",
  ],
  ["sohne", "Söhne", "stripe", "https://klim.co.nz/collections/soehne/"],
  [
    "abc-arizona-flare",
    "ABC Arizona Flare",
    "daylight mintlify",
    "https://abcdinamo.com/typefaces/arizona",
  ],
  ["quadrant-notepad", "Quadrant Notepad", "granola"],
  [
    "gt-walsheim",
    "GT Walsheim",
    "framer",
    "https://www.grillitype.com/font/gt-walsheim",
  ],
  ["arcadia-display", "Arcadia Display", "mercury"],
  [
    "twk-lausanne",
    "TWK Lausanne",
    "ramp",
    "https://weltkern.com/typefaces/twk-lausanne",
  ],
  [
    "ibm-plex-serif",
    "IBM Plex Serif",
    "railway zed",
    "https://fonts.google.com/specimen/IBM+Plex+Serif",
  ],
  [
    "untitled-sans",
    "Untitled Sans",
    "workos",
    "https://klim.co.nz/fonts/untitled-sans/",
  ],
  ["inter", "Inter", "raycast linear", "https://rsms.me/inter/"],
  [
    "die-grotesk",
    "Die Grotesk",
    "notion",
    "https://klim.co.nz/fonts/die-grotesk/",
  ],
  ["roundhog", "RoundHog", "posthog"],
  ["matter", "Matter", "paper-design", "https://displaay.net/typeface/matter"],
  [
    "manrope",
    "Manrope",
    "supabase",
    "https://fonts.google.com/specimen/Manrope",
  ],
  [
    "kmr-waldenburg",
    "KMR Waldenburg",
    "elevenlabs sanity",
    "https://kimeracorp.eu/typefaces/waldenburg",
  ],
  ["cursor-gothic", "Cursor Gothic", "cursor"],
  ["satoshi", "Satoshi", "dub", "https://www.fontshare.com/fonts/satoshi"],
  ["wf-visual-sans", "WF Visual Sans", "webflow"],
].map(([id, name, sources, url]) => ({
  id,
  name,
  sites: sources.split(" "),
  url,
}));
