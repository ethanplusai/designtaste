# Security Policy

For security vulnerabilities or accidentally exposed private information, email **e@ethanplus.ai**. Please include reproduction steps and affected URLs, and do not publish exploits or secrets in a public issue.

## Architecture & Guardrails

- **Static gallery + minimal serverless endpoints**: All gallery pages, fonts, and screenshots are built statically into `apps/gallery/out` with strict CSP (`script-src 'self'`, `frame-ancestors 'none'`, `object-src 'none'`).
- **Open MCP (`/api/mcp/`)**: Read tools only expose public catalog metadata and public shared list IDs (`dt_...`). Optional image previews are fetched strictly from `https://designtaste.wtf/images/<validated-catalog-id>-thumb.jpg` (no user-controlled URLs). The application does not persist MCP search text, including descriptions of unreleased products. Redis rate counters for list creation and submission expire 16 minutes after the last update per address. The shared hourly counter expires after 61 minutes and contains no address. In-memory rate limits also use client addresses, including a 10-minute window for votes. Expired entries may remain in process memory until cleanup or restart. A favorite stores a salted hash of the address until the vote is removed. These details cover application storage. Hosting provider logs have separate retention settings.
- **Shared lists (`/api/lists/`)**: Accepts only validated catalog `site.id`s (1–50 sites), strips HTML/control characters from optional titles, uses random unguessable `dt_...` IDs, and enforces per-IP Redis rate limiting.
- **Favorites ranking (`/api/favorites/`)**: Uses salted hashed per-visitor sets (`SADD`/`SREM`/`SCARD`) to prevent vote stuffing, enforces per-IP rate limiting, and publishes ordered IDs and aggregate like counts for sites, fonts and palettes. Voter hashes remain private. Vercel previews use separate Redis keys.
- **Submissions (`/api/submit/`)**: Validates public HTTPS URLs only, checks Origin/Referer, enforces persistent per-IP and global Redis quotas, deduplicates strictly by structured URL field, and caps the open curation queue at 50 issues.
- **Local capture CLI (`scripts/capture-lib.mjs`)**: Blocks private, loopback, link-local, and direct-IP targets both before navigation and on every intercepted subresource/redirect via DNS resolution.
- **CI safety**: GitHub Actions runs untrusted PRs with `permissions: contents: read`, `persist-credentials: false`, `npm ci --ignore-scripts`, and zero deployment secrets.
