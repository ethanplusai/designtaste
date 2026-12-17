<h1 align="center">
  <img src="docs/images/mark.svg" alt="" width="38" height="38" align="top">
  DesignTaste
</h1>

<p align="center"><strong>Your agent designs from real inspiration, not from its own defaults.</strong></p>

<p align="center">
DesignTaste is two things: the <b>design-taste skill</b>, which makes Claude Code, Codex, Cursor and other agents design the way good designers do, by starting from real websites; and the <b>inspiration library</b> it draws from, 274+ hand-picked sites in a public gallery with a members-only MCP server.
</p>

<p align="center">
  <a href="LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-blue.svg"></a>
  <a href="https://designtaste.wtf/mcp/"><img alt="MCP: Streamable HTTP (Free account)" src="https://img.shields.io/badge/MCP-free%20account-6366f1.svg"></a>
  <a href="package.json"><img alt="Node 22+" src="https://img.shields.io/badge/node-22%2B-informational.svg"></a>
  <a href="https://github.com/ethanplusai/designtaste/actions/workflows/verify.yml"><img alt="Verify gallery" src="https://github.com/ethanplusai/designtaste/actions/workflows/verify.yml/badge.svg"></a>
  <a href="https://github.com/ethanplusai/designtaste/stargazers"><img alt="GitHub stars" src="https://img.shields.io/github/stars/ethanplusai/designtaste?style=flat&logo=github&label=stars&color=18181b&cacheSeconds=3600"></a>
</p>

```sh
npx skills add ethanplusai/designtaste
```

Or in Claude Code: `/plugin marketplace add ethanplusai/designtaste`, then `/plugin install design-taste@designtaste`. Then ask for a design, or type `/design-taste`.

## The design-taste skill

Try `/design-taste redesign` with an existing page or app, or ask “Use DesignTaste to show me three ways to improve this checkout.” [Redesign](skills/design-taste/references/redesign.md) compares three working previews with the original on a local desktop and phone review board. Pick a direction in chat before the agent changes the project. You can also keep the original.

### Why inspiration

Ask an agent to design a page and it designs from memory: an average of every site it has seen. That is why AI-made sites all look alike, with the same font, the same purple gradient and the same centered hero. Telling it "make it modern" or "make it clean" doesn't help, because adjectives just point back at that average.

Designers with taste don't work from a blank page. They collect work they admire, study exactly how it is built, get close to it, and then make it their own.

The design-taste skill starts by asking what a visitor should understand from the picture alone. A scheduling app, for example, could borrow the aligned tracks of an audio editor, the highlighted path of a map and the confirmation slip of a booking flow to show three people finding one shared half hour.

### How it works

1. **Choose what to show.** The agent studies real sites across categories and offers a moodboard with different ways of explaining your product.
2. **Learn the techniques.** It measures type, spacing and color, studies relevant crops and works out how each reference guides the eye.
3. **Build the product visual.** It recreates the strongest techniques with your content, combining them in one scene with a consistent visual system.
4. **Check the first screen.** It hides the marketing copy and inspects desktop and phone renders. If the picture needs the headline to explain it, it revises the picture.
5. **Write the brand standard.** A `BRAND.md` and visual `/brand` page record how to keep the system and product imagery consistent.

### What you can ask

- "Redesign my homepage. Find the inspiration yourself."
- "Make it look like linear.app."
- "I like the hero from stripe.com. Put that on my pricing page."
- "Use my DesignTaste list dt_k8x4m2p9."
- "Closer." (another compare pass) or "Go further." (the agent's best next ideas)

Taking just one piece works as well as a whole page: the script can pull a single section from a site and the agent rebuilds it to fit yours.

The skill borrows design systems, not content. It never copies a site's logo, copy, photos or unlicensed fonts.

### Install

Set your [MCP token](#connect-the-mcp) before launching Claude Code, then install the skill and server together:

```sh
/plugin marketplace add ethanplusai/designtaste
/plugin install design-taste@designtaste
```

Codex, Cursor, Gemini CLI, OpenCode and other agents use the [skills CLI](https://github.com/vercel-labs/skills):

```sh
npx skills add ethanplusai/designtaste
```

For those agents, also [connect the MCP](#connect-the-mcp). The style extraction script needs Node and Playwright. Read the skill itself in [skills/design-taste/SKILL.md](skills/design-taste/SKILL.md).

## The inspiration library

The skill is only as good as its references. DesignTaste is a curated library of 274+ standout websites across 8 categories, picked for their layout, type and restraint. Browse it yourself at **[designtaste.wtf](https://designtaste.wtf)** (free, no account), and your agent reads the same library through an authenticated MCP server, so you both look at the same references.

<p align="center">
  <a href="https://designtaste.wtf">
    <img src="docs/images/demo.gif" alt="Browsing designtaste.wtf: dark-studio 4-column grid of curated websites with hover-to-scroll full-page previews, instant category filters, search, and heart saving." width="100%">
  </a>
</p>

The MCP works on its own too, without the skill:

> Search DesignTaste for dark developer tool landing pages with clean typography.
>
> Use my DesignTaste saved list `dt_k8x4m2p9` via the DesignTaste MCP as visual direction for this homepage.
>
> Inspect Linear and Stripe on DesignTaste with their thumbnails and break down their layout hierarchy before writing CSS.

### Connect the MCP

[Sign in with GitHub](https://designtaste.wtf/account/) and open **MCP access** to create your free DesignTaste token. Save it in your client environment as `DESIGNTASTE_MCP_TOKEN` and restart the client. Use the [client setup guide](https://designtaste.wtf/mcp/) for Cursor or Claude Code. For Codex run

```sh
codex mcp add designtaste --url https://designtaste.wtf/api/mcp/ --bearer-token-env-var DESIGNTASTE_MCP_TOKEN
```

Clients must send `Authorization: Bearer <DesignTaste token>` with every POST. Existing anonymous connections need reconfiguration. Clients that only support interactive OAuth cannot connect yet. Keep tokens out of chat, URLs, and source control. One token per account expires after 90 days. Disconnect it from your profile at any time. The account allows 60 messages per UTC minute and 1,000 per UTC day, including each batch member. MCP cannot read private boards or change profile details.

## Shareable moodboards, no login

You do not need an account to curate a project brief for your agent or team:

1. Browse **[designtaste.wtf](https://designtaste.wtf)** and tap the heart button on 3–6 sites whose craft fits what you are building.
2. Open **Saved** and click **Create share ID** (with an optional title).
3. Copy the short ID (`dt_xxxxxxxx`), the clickable link (`https://designtaste.wtf/?list=dt_xxxxxxxx`), or the one-click agent prompt.

Your agent can call `get_saved_list` with `include_images: true` to inspect the editorial notes **and** receive the actual screenshot thumbnails inline as MCP image blocks, or call `create_saved_list` itself to assemble a shortlist and hand you back a link you can review in the browser.

## Available MCP tools (with interactive in-chat UI)

In hosts that support **[MCP Apps](https://modelcontextprotocol.io/docs/extensions/apps)** (Claude Desktop, Claude.ai, Claude Code, ChatGPT, and Cursor), DesignTaste renders an interactive dark-studio gallery right inside the conversation: browse screenshots, switch category pills, search live, click into site details, heart sites into an in-chat moodboard tray, mint a `dt_...` share ID, or click **Use as direction** in one tap. Terminal and non-UI agents receive the exact same data cleanly as text (plus optional inline JPEG image blocks).

<p align="center">
  <img src="docs/images/mcp-app.png" alt="DesignTaste rendered inside a chat via MCP Apps: interactive dark-studio browser with search, category pills, website thumbnails, heart saving, and a sticky moodboard tray with Create share ID and Use as direction buttons." width="100%">
</p>

| Tool | What it does |
| --- | --- |
| `browse_gallery` | Open the interactive DesignTaste browser inside chat with search, category pills, sorting, pagination, and heart moodboarding. |
| `search_fonts` | Browse typefaces by family or style, compare open font samples and sort by likes. |
| `get_font` | Get official family and license links. Open fonts include npm and CSS. Fontshare includes a fixed image. Commercial entries link out for preview and licensing. |
| `search_palettes` | Find palettes by name, hex or color family and sort by likes. |
| `get_palette` | Inspect five swatches, contrast ratios, CSS variables and nine soft gradients. |
| `search_sites` | Filter all 274+ curated websites by keyword, category, visual tag, or `popular` / `curated` / `newest` / `az` order. |
| `get_site` | Inspect editorial notes, similar references, tags and URL. Pass `include_image: true` to receive the thumbnail directly as an MCP image block. |
| `find_similar_sites` | Match visually similar websites from a reference site ID (e.g. `linear`) or style tags and category. |
| `discover_random` | Pull a fresh random set of curated sites (optionally by category or tag) with a live **Shuffle** button. |
| `list_categories` | Explore all 8 design categories with counts, preview thumbnails, and clickable top visual tags. |
| `get_saved_list` | Render any shared `dt_...` moodboard in order, with optional inline thumbnail images for vision models. |
| `create_saved_list` | Create a shareable `dt_...` moodboard from valid catalog site IDs and return a clickable `designtaste.wtf/?list=...` URL. |
| `submit_site` | Get the GitHub sign-in link for submissions. |

### Fonts and colors

Ask “Find a teal palette, show its soft gradients and give me the CSS for one with a serif heading.”

1. Call `search_palettes` with `{"color":"teal","sort":"popular"}` or use `query` for a name or hex. Color families match the accent, support or midtone. Call `get_palette` with a returned ID, e.g. `{"id":"lagoon"}`. Each contrast ratio describes text on a solid swatch. Check the final placement separately on a gradient.
2. Call `search_fonts` with `{"category":"serif","limit":4}`. Call `get_font` with `{"id":"instrument-serif"}`. The import covers the displayed Latin weight. Check the included license and required scripts before choosing a font.
3. Both searches support `offset`, `limit` (up to 24), and `sort` (`curated`, `az`, or `popular` for aggregate likes). Both libraries are read-only over MCP. Shared moodboards accept website IDs only.

For [Nature](https://designtaste.wtf/colors/nature/), call `search_palettes` with `{"nature":true,"query":"turtle"}`. Use `get_palette` with a matching ID to access `nature.url`, the interactive color map. The optional `nature` object includes a thumbnail, a full image and five markers. Each marker gives pixel coordinates from the top left of the full image, the original palette hex and the sampled WebP hex. These AI-generated scenes illustrate existing palettes. Credit them as AI studies and use `paletteHex` for design tokens.

MCP Apps can show specimens and gradient choices. Other clients receive structured data and text. Without MCP, use [fonts.json](https://designtaste.wtf/fonts.json) and [colors.json](https://designtaste.wtf/colors.json) for the static catalogs.


The server also exposes the `ui://designtaste/app.html` MCP App resource, data resources (`designtaste://catalog/summary`, `designtaste://categories`), server icons (`icon-192.png` + `favicon.svg`), and the `apply_saved_list` prompt.

## The gallery

- **Straight to the websites.** Compact sticky glass pill header, category filter rail, keyboard search (`/`), and a dense grid with zero fluff above the fold.
- **Full-page hover-to-scroll previews.** 238 of 274 entries carry stitched full-page captures that smoothly pan on desktop hover (`Pause scroll` and `prefers-reduced-motion` are honored).
- **Mobile-first memory discipline.** Responsive `<picture>` serves tiny `640×400` thumbnails on touch devices with 36-card progressive batching so iOS Safari stays fast and crash-free.
- **Favorite-weighted ranking without vanity metrics.** Hearts sync anonymously to Upstash Redis so standout sites rise naturally under the default `Popular` sort, without ever cluttering cards with counts.
- **Member submissions.** Sign in with GitHub to submit via the modal or `/submit/`. MCP points to the form.

## Run locally

You need Node.js 22 or newer (24 recommended).

```sh
git clone https://github.com/ethanplusai/designtaste.git
cd designtaste
npm ci --ignore-scripts
npm run dev
```

Open http://127.0.0.1:4382.

```sh
npm test          # catalog integrity, SSRF/URL safety, rendering, favorites, lists, MCP, and submission tests
npm run verify    # full test suite, static site build, and 18,000+ generated link/asset checks
```

## Curation CLI

Capture and add a new website in one command. The script auto-detects local Chrome/Chromium, blocks private-network SSRF targets and redirects, captures a stitched full-page screenshot with sticky chrome hidden, optimizes to mozjpeg, computes dimensions + SHA-256, and updates `apps/gallery/sites.json`:

```sh
npm run site:capture -- \
  --url https://example.com \
  --name "Example" \
  --category "Design tools" \
  --description "One crisp sentence about what makes it stand out." \
  --tags "Dark,Minimal"
```

Other curator utilities:

- `npm run site:from-issue -- <issue-number>`: read a `submission` GitHub issue via `gh`, capture the site, and append it to `apps/gallery/sites.json`.
- `npm run site:recapture`: upgrade viewport-only captures in `apps/gallery/sites.json` to tall stitched screenshots (`--all` refreshes every site).
- `npm run site:add -- --help`: add an entry from an existing local screenshot without launching a browser.

## Self-hosting & environment variables

The static gallery builds cleanly anywhere (`npm run build` outputs `apps/gallery/out`). The account API uses the existing KV REST store. Configure the GitHub OAuth callback at `https://designtaste.wtf/api/auth/callback/github`. Keep production credentials production-only. To test one trusted preview branch, use a separate GitHub OAuth app with the same callback path on its stable VERCEL_BRANCH_URL and a fresh encryption key. Scope all three variables to that branch only. Preview accounts, sessions and MCP quotas use separate storage keys.

Guest hearts stay in the browser. Signed-in hearts sync across devices and appear with outside inspiration when you make your profile public. Boards always stay private. Work requires an ownership confirmation and remains public until unpublished, even on private profiles. Public list IDs are separate snapshots. Submissions require GitHub sign-in and editorial review.

| Variable | Required | Purpose |
| --- | --- | --- |
| `GITHUB_CLIENT_ID` and `GITHUB_CLIENT_SECRET` | Accounts | GitHub OAuth identity. Access tokens are discarded after reading the profile. |
| `DT_ACCOUNT_KEY` | Accounts | Stable random encryption key, at least 32 random bytes. Losing or changing it makes existing accounts unreadable. |
| `KV_REST_API_URL` & `KV_REST_API_TOKEN` | Accounts | Upstash Redis REST credentials (`UPSTASH_REDIS_REST_*` also supported) for persistent `dt_...` shared lists, global `Popular` ranking, and cross-instance rate limits. |
| `GITHUB_SUBMISSIONS_TOKEN` | Optional | Fine-grained PAT scoped only to `Issues: Read and write` on this repo so `/api/submit/` can open `submission` issues directly (falls back to a one-click pre-filled GitHub issue URL if unset). |

## Security, credits, and license

- **Safe by design.** The MCP server only reads public catalog metadata and validated public list IDs. `include_image` only fetches catalog thumbnails from `designtaste.wtf/images/<validated-id>-thumb.jpg` (zero SSRF surface). Writes are validated against catalog IDs or public HTTPS URLs and rate-limited per IP. See [SECURITY.md](SECURITY.md) for reporting vulnerabilities.
- **Content & attribution.** Website designs, screenshots, names, logos and trademarks remain the property of their respective creators. See [CONTENT_POLICY.md](CONTENT_POLICY.md) or email **e@ethanplus.ai** for corrections or removal requests.
- **License.** Original DesignTaste code and documentation are **[MIT licensed](LICENSE)**. Contributions are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md).

### Review typefaces from the gallery

Run `node scripts/audit-typefaces.mjs linear figma > /tmp/design-type.jsonl` locally, or omit IDs to sample the full catalog. The script uses the existing guarded browser to query rendered glyphs on public pages. It samples up to 120 text elements with Latin letters in the first 6,000 pixels. It cannot identify every face in video, canvas, frames or other views. Review ambiguous names and system fallbacks manually. Keep this working file outside the repository.

Verify the family, license and official source before adding a specimen or referral. Keep site attribution out of the font catalog. Never copy webfonts from reference sites.
