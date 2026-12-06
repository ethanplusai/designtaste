# Contributing to DesignTaste

DesignTaste is an independent, MIT open-source website inspiration gallery and open MCP server. Anyone can submit a website or improve the codebase.

## Submitting a website

The fastest way — no GitHub account required — is dropping the URL on **[designtaste.wtf/submit/](https://designtaste.wtf/submit/)** or calling the `submit_site` tool on the open MCP (`https://designtaste.wtf/api/mcp/`).

### What fits

A distinct point of view, thoughtful typography and hierarchy, a strong product presentation, or an unusually well-executed interaction across **AI tools, Design tools, Developer tools, SaaS, Product, Portfolio, Experimental, or 404 pages**.

Do not submit parked domains, phishing, malware, adult content, stolen work, affiliate redirects, duplicate sites, or paywalled/private pages. Never include personal or account data in screenshots. Maintainers have final editorial discretion.

### Opening a pull request directly

1. **Check for duplicates** in `apps/gallery/sites.json`.
2. **Fork and create a branch**, e.g. `feat/add-example`, and run `npm ci --ignore-scripts` with Node 24.
3. **Capture & add** with the built-in Playwright stitched capture CLI (or `npm run site:add` with an existing local screenshot):

```sh
npm run site:capture -- \
  --url "https://example.com/" \
  --name "Example" \
  --category "AI tools" \
  --description "A quiet product site with a clear visual hierarchy." \
  --tags "Minimal,Product-led"
```

4. **Verify locally** with `npm run verify` (runs all tests, builds the static gallery, and checks every generated link/asset), then open a PR explaining what makes the design stand out and disclosing any affiliation.

## Code contributions

Keep the gallery fast, static-first, mobile-safe, and progressively enhanced. Preserve semantic links, keyboard accessibility, reduced motion, strict CSP (`script-src 'self'`), URL validation, and creator attribution. Write unit tests in `tests/` for behavior changes and run `npm run verify` before opening a PR.

CI runs untrusted PRs with read-only permissions (`contents: read`), no persisted checkout credentials, and zero deployment secrets. Never commit tokens or credentials.

## Improving the skill

The `design-with-taste` skill lives in `plugins/designtaste/skills/design-with-taste/`. Keep it about process, not a visual style: nothing in it should push agents toward one look. Keep `SKILL.md` short and put detail in `references/`. `tests/gallery-skills.test.mjs` checks the manifests and links, and `claude plugin validate .` checks the Claude Code packaging if you have Claude Code installed.

## Corrections & removal

For updates, attribution fixes, or removal requests, email **e@ethanplus.ai** (see [CONTENT_POLICY.md](CONTENT_POLICY.md)).
