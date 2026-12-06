<h1 align="center">
  <img src="docs/images/mark.svg" alt="" width="38" height="38" align="top">
  DesignTaste
</h1>

<p align="center"><strong>Curated website design inspiration for humans and the agents that build for them.</strong></p>

<p align="center">
274+ hand-picked websites in a fast, dark-studio gallery — paired with an open, zero-auth MCP server and shareable moodboard IDs so Cursor, Claude Code, Codex and ChatGPT can inspect real visual references while they build.
</p>

<p align="center">
  <a href="LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-blue.svg"></a>
  <a href="https://designtaste.wtf/mcp/"><img alt="MCP: Streamable HTTP (No Auth)" src="https://img.shields.io/badge/MCP-open%20%C2%B7%20no%20auth-6366f1.svg"></a>
  <a href="package.json"><img alt="Node 22+" src="https://img.shields.io/badge/node-22%2B-informational.svg"></a>
  <a href="https://github.com/ethanplusai/designtaste/actions/workflows/verify.yml"><img alt="Verify gallery" src="https://github.com/ethanplusai/designtaste/actions/workflows/verify.yml/badge.svg"></a>
  <a href="https://github.com/ethanplusai/designtaste/stargazers"><img alt="GitHub stars" src="https://img.shields.io/github/stars/ethanplusai/designtaste?style=flat&logo=github&label=stars&color=18181b&cacheSeconds=3600"></a>
</p>

**Want to browse it live or connect your agent right now? [designtaste.wtf](https://designtaste.wtf) is free, open, and needs no account.**

<p align="center">
  <a href="https://designtaste.wtf">
    <img src="docs/images/demo.gif" alt="Browsing designtaste.wtf: dark-studio 4-column grid of curated websites with hover-to-scroll full-page previews, instant category filters, search, and heart saving." width="100%">
  </a>
</p>

## Why it exists

Coding agents can write clean code, but ask them to design a landing page from a blank prompt and you usually get the same generic SaaS template. Describing taste in adjectives rarely works; showing three real websites that nail the layout, pacing and restraint works immediately.

DesignTaste keeps a curated library of 274+ standout websites across 8 categories — and exposes the entire library over an **open remote MCP server** so you and your agent look at the same references:

> Search DesignTaste for dark developer tool landing pages with clean typography.
>
> Use my DesignTaste saved list `dt_k8x4m2p9` via the DesignTaste MCP as visual direction for this homepage.
>
> Inspect Linear and Stripe on DesignTaste with their thumbnails and break down their layout hierarchy before writing CSS.

## Connect the Open MCP

No account, no API key, and nothing to install locally. Point any MCP client at `https://designtaste.wtf/api/mcp/`.

### Cursor / Claude Desktop / Windsurf

```json
{
  "mcpServers": {
    "designtaste": {
      "url": "https://designtaste.wtf/api/mcp/"
    }
  }
}
```

### Claude Code CLI

```sh
claude mcp add --transport http designtaste https://designtaste.wtf/api/mcp/
```

### Codex CLI

```sh
codex mcp add designtaste --url https://designtaste.wtf/api/mcp/
```

Full setup instructions and live tool docs are also hosted at **[designtaste.wtf/mcp/](https://designtaste.wtf/mcp/)**.

<p align="center">
  <img src="docs/images/mcp-page.png" alt="The designtaste.wtf/mcp/ page showing the zero-auth Streamable HTTP endpoint and one-click setup snippets for Cursor, Claude Desktop, Windsurf, Claude Code and Codex." width="100%">
</p>

## The design-with-taste skill

The MCP gives your agent references. The skill teaches it what to do with them: the process a good designer follows, written for agents. With it installed, your agent:

- **Raises its own bar.** It writes down the obvious version first so it can beat it, names one signature moment before building, and offers a "go further" pass when it's done.
- **Finds references with you.** It turns what you say into DesignTaste searches, shows you two or three directions as a shareable moodboard, and asks which is closer before building anything big.
- **Looks at real sites.** It opens references in a browser, scrolls and hovers like a person, and reads the CSS behind the effects it wants to borrow. It takes techniques, never logos or copy.
- **Checks its work with its eyes.** It screenshots what it built at phone and desktop widths and compares it to the references before calling it done.
- **Writes your taste down** in a `BRAND.md` or `DESIGN.md` so the next session keeps it.

It isn't a style. Nothing in it makes your site look like DesignTaste; the result should look like yours.

### Install

Any agent (Claude Code, Cursor, Codex, OpenCode and more), with the [skills CLI](https://github.com/vercel-labs/skills):

```sh
npx skills add ethanplusai/designtaste
```

Then connect the MCP above if you haven't already.

Claude Code plugin, which installs the skill and connects the MCP in one step:

```sh
/plugin marketplace add ethanplusai/designtaste
/plugin install designtaste@designtaste
```

The skill lives in [`plugins/designtaste/skills/design-with-taste`](plugins/designtaste/skills/design-with-taste/SKILL.md).

### Steering it

Your agent uses the skill on its own whenever it designs something. These phrases push it:

- **"Go further."** It lists bolder ideas and builds the best ones.
- **"Show me options."** It goes back to references and shows you directions.
- **"Impress me."** It takes a bigger swing.
- **"Use my list dt_xxxxxxxx."** It treats your DesignTaste moodboard as the brief.

## Shareable moodboards, no login

You do not need an account to curate a project brief for your agent or team:

1. Browse **[designtaste.wtf](https://designtaste.wtf)** and tap the heart button on 3–6 sites whose craft fits what you are building.
2. Open **Saved** and click **Create share ID** (with an optional title).
3. Copy the short ID (`dt_xxxxxxxx`), the clickable link (`https://designtaste.wtf/?list=dt_xxxxxxxx`), or the one-click agent prompt.

Your agent can call `get_saved_list` with `include_images: true` to inspect the editorial notes **and** receive the actual screenshot thumbnails inline as MCP image blocks — or call `create_saved_list` itself to assemble a shortlist and hand you back a link you can review in the browser.

## Available MCP tools (with interactive in-chat UI)

In hosts that support **[MCP Apps](https://modelcontextprotocol.io/docs/extensions/apps)** (Claude Desktop, Claude.ai, Claude Code, ChatGPT, and Cursor), DesignTaste renders an interactive dark-studio gallery right inside the conversation: browse screenshots, switch category pills, search live, click into site details, heart sites into an in-chat moodboard tray, mint a `dt_...` share ID, or click **Use as direction** in one tap. Terminal and non-UI agents receive the exact same data cleanly as text (plus optional inline JPEG image blocks).

<p align="center">
  <img src="docs/images/mcp-app.png" alt="DesignTaste rendered inside a chat via MCP Apps: interactive dark-studio browser with search, category pills, website thumbnails, heart saving, and a sticky moodboard tray with Create share ID and Use as direction buttons." width="100%">
</p>

| Tool | What it does |
| --- | --- |
| `browse_gallery` | Open the interactive DesignTaste browser inside chat with search, category pills, sorting, pagination, and heart moodboarding. |
| `search_sites` | Filter all 274+ curated websites by keyword, category, visual tag, or `popular` / `curated` / `newest` / `az` order. |
| `get_site` | Inspect editorial notes, similar references, tags and URL — pass `include_image: true` to receive the thumbnail directly as an MCP image block. |
| `find_similar_sites` | Match visually similar websites from a reference site ID (e.g. `linear`) or style tags and category. |
| `discover_random` | Pull a fresh random set of curated sites (optionally by category or tag) with a live **Shuffle** button. |
| `list_categories` | Explore all 8 design categories with counts, preview thumbnails, and clickable top visual tags. |
| `get_saved_list` | Render any shared `dt_...` moodboard in order, with optional inline thumbnail images for vision models. |
| `create_saved_list` | Create a shareable `dt_...` moodboard from valid catalog site IDs and return a clickable `designtaste.wtf/?list=...` URL. |
| `submit_site` | Submit any public HTTPS website URL directly into the curated review queue. |

The server also exposes the `ui://designtaste/app.html` MCP App resource, data resources (`designtaste://catalog/summary`, `designtaste://categories`), server icons (`icon-192.png` + `favicon.svg`), and the `apply_saved_list` prompt.

## The gallery

- **Straight to the websites.** Compact sticky glass pill header, category filter rail, keyboard search (`/`), and a dense grid with zero fluff above the fold.
- **Full-page hover-to-scroll previews.** 238 of 274 entries carry stitched full-page captures that smoothly pan on desktop hover (`Pause scroll` and `prefers-reduced-motion` are honored).
- **Mobile-first memory discipline.** Responsive `<picture>` serves tiny `640×400` thumbnails on touch devices with 36-card progressive batching so iOS Safari stays fast and crash-free.
- **Favorite-weighted ranking without vanity metrics.** Hearts sync anonymously to Upstash Redis so standout sites rise naturally under the default `Popular` sort — without ever cluttering cards with counts.
- **Frictionless submissions.** Drop any public HTTPS URL via the in-app **Submit** modal, `/submit/`, or MCP `submit_site`.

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

- `npm run site:from-issue -- <issue-number>` — read a `submission` GitHub issue via `gh`, capture the site, and append it to `apps/gallery/sites.json`.
- `npm run site:recapture` — upgrade viewport-only captures in `apps/gallery/sites.json` to tall stitched screenshots (`--all` refreshes every site).
- `npm run site:add -- --help` — add an entry from an existing local screenshot without launching a browser.

## Self-hosting & environment variables

The static gallery builds cleanly anywhere (`npm run build` outputs `apps/gallery/out`). Deploying on Vercel also enables the four serverless endpoints under `api/` (`mcp.js`, `lists.js`, `favorites.js`, `submit.js`):

| Variable | Required | Purpose |
| --- | --- | --- |
| `KV_REST_API_URL` & `KV_REST_API_TOKEN` | Optional | Upstash Redis REST credentials (`UPSTASH_REDIS_REST_*` also supported) for persistent `dt_...` shared lists, global `Popular` ranking, and cross-instance rate limits. |
| `GITHUB_SUBMISSIONS_TOKEN` | Optional | Fine-grained PAT scoped only to `Issues: Read and write` on this repo so `/api/submit/` and MCP `submit_site` open `submission` issues directly (falls back to a one-click pre-filled GitHub issue URL if unset). |

## Security, credits, and license

- **Safe by design.** The MCP server only reads public catalog metadata and validated public list IDs. `include_image` only fetches catalog thumbnails from `designtaste.wtf/images/<validated-id>-thumb.jpg` (zero SSRF surface). Writes are validated against catalog IDs or public HTTPS URLs and rate-limited per IP. See [SECURITY.md](SECURITY.md) for reporting vulnerabilities.
- **Content & attribution.** Website designs, screenshots, names, logos and trademarks remain the property of their respective creators. See [CONTENT_POLICY.md](CONTENT_POLICY.md) or email **e@ethanplus.ai** for corrections or removal requests.
- **License.** Original DesignTaste code and documentation are **[MIT licensed](LICENSE)**. Contributions are welcome — see [CONTRIBUTING.md](CONTRIBUTING.md).
