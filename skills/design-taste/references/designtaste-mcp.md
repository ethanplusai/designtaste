# Using the DesignTaste MCP

DesignTaste (designtaste.wtf) is a hand-picked gallery of standout websites with an open MCP server. It needs no account and no API key.

## Connecting

If the `designtaste` tools aren't available, the server isn't connected. Endpoint: `https://designtaste.wtf/api/mcp/` (Streamable HTTP, no auth).

- Claude Code: `claude mcp add --transport http designtaste https://designtaste.wtf/api/mcp/`
- Codex: `codex mcp add designtaste --url https://designtaste.wtf/api/mcp/`
- Cursor, Claude Desktop, Windsurf: add `{ "mcpServers": { "designtaste": { "url": "https://designtaste.wtf/api/mcp/" } } }`

Installing the design-taste plugin for Claude Code connects it automatically. Don't edit the person's config without asking. Tell them the one line to run, and carry on with the fallback below meanwhile.

## Tools

| Tool | Use it to |
| --- | --- |
| `search_fonts` | Browse free typefaces by family or style, compare sample text and sort by likes. |
| `get_font` | Get a font’s license, family page, preview weight, npm command and CSS import. |
| `search_palettes` | Find palettes by name, hex or color family and sort by likes. |
| `get_palette` | Inspect five swatches, contrast ratios, CSS variables and nine soft gradients. |
| `search_sites` | Find sites by `query`, `category`, `tag` and `sort` (`popular`, `curated`, `newest`, `az`). `limit` up to 40. |
| `find_similar_sites` | Find sites like one in the catalog (`id`) or like a set of `tags`, optionally within a `category`. |
| `get_site` | Read one site's notes. Pass `include_image: true` to receive its screenshot. |
| `discover_random` | Pull a random set, optionally by `category` or `tag`, to break out of the obvious. |
| `list_categories` | See categories with counts and their most common tags. |
| `get_saved_list` | Read a shared moodboard by `id` (`dt_xxxxxxxx`). Pass `include_images: true` to see the screenshots. |
| `create_saved_list` | Make a moodboard from site `ids` with an optional `title`. Returns a link the person can open. |
| `browse_gallery` | Open the interactive gallery inside chat, in apps that support MCP Apps. Good when the person wants to browse themselves. |
| `submit_site` | Suggest a site for the gallery. Only when the person asks. |

### Fonts and colors

Ask “Find a teal palette, show its soft gradients and give me the CSS for one with a serif heading.”

1. Call `search_palettes` with `{"color":"teal","sort":"popular"}` or use `query` for a name or hex. Color families match the accent, support or midtone. Call `get_palette` with a returned ID, e.g. `{"id":"lagoon"}`. Each contrast ratio describes text on a solid swatch. Check the final placement separately on a gradient.
2. Call `search_fonts` with `{"category":"serif","limit":4}`. Call `get_font` with `{"id":"instrument-serif"}`. The import covers the displayed Latin weight. Check the included license and required scripts before choosing a font.
3. Both searches support `offset`, `limit` (up to 24), and `sort` (`curated`, `az`, or `popular` for aggregate likes). Both libraries are read-only over MCP. Shared moodboards accept website IDs only.

For [Nature](https://designtaste.wtf/colors/nature/), call `search_palettes` with `{"nature":true,"query":"turtle"}`. Use `get_palette` with a matching ID to access `nature.url`, the interactive color map. The optional `nature` object includes a thumbnail, a full image and five markers. Each marker gives pixel coordinates from the top left of the full image, the original palette hex and the sampled WebP hex. These AI-generated scenes illustrate existing palettes. Credit them as AI studies and use `paletteHex` for design tokens.

MCP Apps can show specimens and gradient choices. Other clients receive structured data and text. Without MCP, use [fonts.json](https://designtaste.wtf/fonts.json) and [colors.json](https://designtaste.wtf/colors.json) for the static catalogs.


## What a site record gives you

- `description`: what the site is.
- `observation`: what the design does, written by a curator.
- `lesson` (on some sites): the principle worth taking.
- `caution` (on some sites): how copying it goes wrong, or what to adapt.
- `tags`, `category`, `theme` (light or dark).
- `url`: the live site, for studying it in a browser.
- `thumbUrl` (640×400), `previewUrl` (720 wide) and `imageUrl` (a tall full-page capture). The full-page capture shows the page's whole rhythm; the thumbnail only shows the top.
  `include_image` returns only the thumbnail, which is enough to choose but not enough to build from.
  To study an anchor, open the site itself in a browser. If you can't, open `imageUrl` in a browser
  (a plain HTTP fetch of these image URLs can be refused as bot traffic) and read it in crops about
  one screen tall, top to bottom, so type sizes and spacing are readable.

Treat the notes as a curator's starting point. Extract the anchor's real styles from the live site with `scripts/extract-style.mjs` (see recreating-a-design.md).

## Categories and tags

Categories: AI tools, Design tools, Developer tools, SaaS, Product, Portfolio, Experimental, 404 pages.

Common tags: Product-led, Dark, Minimal, Editorial, Light, Clean, Colorful, Technical, Playful, Grid, Typography, Typographic, Motion, Interactive, Photographic, Bold, Visual, 3D, Monochrome, Hardware, Experimental, Gradient, Illustrative, WebGL. Call `list_categories` for the current set, since the catalog grows.

## Search recipes

Translate the person's words into searches. Several narrow searches beat one broad one.

- **They named a site that's in the catalog:** `find_similar_sites` with its `id`, then `get_site` on the best three.
- **They described a feeling:** map it to tags. "Calm and premium" → `Minimal` + `Editorial` + `Light`. "Technical but beautiful" → `Technical` + `Dark` + `Typography`. "Fun" → `Playful` + `Colorful` + `Interactive`.
- **They described the product:** search the `category` that matches it, then once more outside it. A developer tool can learn a lot from a portfolio or an experimental site.
- **You keep getting the same sites:** use `discover_random` with a tag, or sort by `newest`.
- **A specific element:** search for it directly ("pricing", "404", "3D hero", "rotating headline").

Look at the images before choosing. Never pick references from text alone.

## Making a moodboard for a check-in

1. For an open brief, pick 4 to 8 sites. Group the strongest visual techniques into 2 or 3 ways to explain this product. One direction can draw on several sites.
2. `create_saved_list` with their ids in a sensible order and a title like "Directions for <project>".
3. Send the link and describe what the viewer will see in each approach. Name the source of each useful technique and ask which scene communicates the value most clearly.

If they edit the moodboard in the browser and share a new `dt_...` ID back, read it with `get_saved_list` and treat it as the brief.

## Without the MCP

The gallery still works in a browser:

- Search: `https://designtaste.wtf/?q=<words>`
- A shared moodboard: `https://designtaste.wtf/?list=dt_xxxxxxxx`
- One site's page: `https://designtaste.wtf/sites/<id>/`

You can send these links to the person and ask which ones they like, or open them yourself if you have a browser.
