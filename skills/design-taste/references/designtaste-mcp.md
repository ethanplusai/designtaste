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
| `search_sites` | Find sites by `query`, `category`, `tag` and `sort` (`popular`, `curated`, `newest`, `az`). `limit` up to 40. |
| `find_similar_sites` | Find sites like one in the catalog (`id`) or like a set of `tags`, optionally within a `category`. |
| `get_site` | Read one site's notes. Pass `include_image: true` to receive its screenshot. |
| `discover_random` | Pull a random set, optionally by `category` or `tag`, to break out of the obvious. |
| `list_categories` | See categories with counts and their most common tags. |
| `get_saved_list` | Read a shared moodboard by `id` (`dt_xxxxxxxx`). Pass `include_images: true` to see the screenshots. |
| `create_saved_list` | Make a moodboard from site `ids` with an optional `title`. Returns a link the person can open. |
| `browse_gallery` | Open the interactive gallery inside chat, in apps that support MCP Apps. Good when the person wants to browse themselves. |
| `submit_site` | Suggest a site for the gallery. Only when the person asks. |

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

Common style tags: Product-led, Dark, Minimal, Editorial, Light, Clean, Colorful, Technical, Playful, Grid, Typography, Typographic, Motion, Interactive, Photographic, Bold, Visual, 3D, Monochrome, Hardware, Experimental, Gradient, Illustrative, WebGL. Call `list_categories` for the current set, since the catalog grows.

One tag is about where a site comes from, not how it looks: **`YC`**, the websites of Y Combinator-backed companies (about 50, mostly AI tools, developer tools and SaaS; browse them at `https://designtaste.wtf/y-combinator/`). Use it with `search_sites` or `discover_random`, together with a category or a style tag. `find_similar_sites` ignores it, because two YC companies aren't alike just for being YC.

## Search recipes

Translate the person's words into searches. Several narrow searches beat one broad one.

- **They named a site that's in the catalog:** `find_similar_sites` with its `id`, then `get_site` on the best three.
- **They described a feeling:** map it to tags. "Calm and premium" → `Minimal` + `Editorial` + `Light`. "Technical but beautiful" → `Technical` + `Dark` + `Typography`. "Fun" → `Playful` + `Colorful` + `Interactive`.
- **They described the product:** search the `category` that matches it, then once more outside it. A developer tool can learn a lot from a portfolio or an experimental site.
- **They mentioned YC in any form, or they're an early-stage software startup:** `search_sites` with `tag: "YC"` and their category (a query like "Y Combinator" also works), then the same category without the tag, and pick from both.
- **You keep getting the same sites:** use `discover_random` with a tag, or sort by `newest`.
- **A specific element:** search for it directly ("pricing", "404", "3D hero", "rotating headline").

Look at the images before choosing. Never pick references from text alone.

## When the library has nothing that fits

The library is websites, mostly software and studios. If two or three searches turn up nothing for their kind of product (a restaurant, a law firm, a game, a slide deck, an email), don't stretch a poor match and don't fill the gap from memory. Tell the person what you searched, and ask for two or three sites or screenshots they love from anywhere. Their links are references like any other: extract them the same way. Suggest they submit the good ones (`submit_site`) only if they want to.

## Making a moodboard for a check-in

1. Pick 4 to 8 sites that fall into 2 or 3 clearly different directions.
2. `create_saved_list` with their ids in a sensible order and a title like "Directions for <project>".
3. Send the link, the directions with one line each on what you'd take, and one question.

If they edit the moodboard in the browser and share a new `dt_...` ID back, read it with `get_saved_list` and treat it as the brief.

## Without the MCP

The gallery still works in a browser:

- Search: `https://designtaste.wtf/?q=<words>`
- A shared moodboard: `https://designtaste.wtf/?list=dt_xxxxxxxx`
- One site's page: `https://designtaste.wtf/sites/<id>/`

You can send these links to the person and ask which ones they like, or open them yourself if you have a browser.
