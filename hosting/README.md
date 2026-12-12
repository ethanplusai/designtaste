# Fixed-price gallery origin

The normal gallery build, Node endpoints and durable data store run on one machine.
Caddy handles TLS, static files and MCP GET/HEAD without calling Node. A separate
Node process handles API requests. A private Valkey instance stores the same keys
and command format through a Redis REST bridge. Only Caddy publishes host ports.
The fixed-host build omits Vercel Analytics. No DNS or deployment changes occur
when running the tests.

## Cost and availability

Use a flat monthly server with no per-request fee and unmetered or throttled
outbound traffic, no paid burst capacity, fixed storage and fixed-price backups.
Include IPv4, taxes, build, monitoring and backup charges in the quote. Aim below
$30 per month total, well under $5 per day even in February. Reject metered
overages. A monthly invoice can still post on one day. Check the actual offer
before ordering. Using this configuration while the old origin still gets requests
does not bound the old provider’s bill.

Reserve at least two cores, 4 GB RAM and room for build layers and backups.
The API has a one-core and 512 MB limit. Valkey refuses new writes at 512 MB
instead of evicting account data. Monitor free space, memory, HTTP errors and
backup freshness. Keep daily encrypted off-host backups of the records volume
and separately escrow the encryption key. Test a restore before opening writes.
This single-host setup isolates API failures but cannot survive a host outage.

## Acceptance and cutover

1. Run `sh hosting/check.sh` with Docker Compose 2.24.4 or later. It uses a
   temporary isolated stack, no host ports, no production credentials and no
   external database. It checks the site again after stopping the API.
2. After explicit PR merge approval, use a GitHub-integrated Compose host that
   builds only from the approved main commit with `hosting/compose.yaml`. Keep
   the Compose project name stable across releases for persistent volumes.
   Do not upload a local build. Configure a fresh high-entropy DT_STORE_TOKEN.
   Set DESIGN_TASTE_CURATOR_TOKEN via the host secret store. For the accounts
   release, configure GITHUB_CLIENT_ID, GITHUB_CLIENT_SECRET and DT_ACCOUNT_KEY.
   Preserve the original DT_ACCOUNT_KEY when migrating existing user data.
   If the old key cannot be exported, resolve migration before taking signups.
3. Before any traffic moves, compare the source SHA with GitHub and the current
   production deployment. Verify TLS, canonical host, apex and www handling,
   forwarded client IPs, the GitHub callback, CSP, listing and image responses,
   byte-range video playback, MCP POST and GET 405. Caddy expects direct traffic,
   not an unconfigured reverse proxy. Keep the existing origin serving until
   acceptance. Use a temporary approved hostname for staging and avoid sending
   production credentials to previews.
4. Plan a consistent migration of only DesignTaste data including pending
   submissions, decisions, favorite counts, active list TTLs and any encrypted
   accounts. Reconcile concurrent writes and verify counts and sample reads
   before switching. Never start production against an empty replacement store.
5. DNS cutover and retirement of billable Vercel routes require separate approval.
   Verify real traffic and costs on both providers. Preserve the previous origin
   until the rollback window ends. Before rollback reconcile any new writes and
   route to a verified GitHub release with compatible account support.

## US VPS setup

Target the US [OVHcloud VPS-1](https://us.ovhcloud.com/vps/) with 2 vCores,
4 GB RAM, 40 GB NVMe, 500 Mbps unmetered traffic and included daily backup.
Recheck renewal price, term, traffic policy, region and total including tax
before approving an order. The base plan fits the resource target. Keep builds
on a dedicated machine and watch memory on the first release. Keep a separate
backup outside the host.

1. Use a supported Ubuntu LTS server with security updates, Docker Engine and
   Compose v2.24.4+, Bash, Git, tar and flock. Allow HTTPS and HTTP to Caddy.
   Publish no API, readiness or data ports. Use key-only administrator access
   and a separate restricted dtdeploy account. Docker administration is
   privileged. Use a dedicated VPS and protect the GitHub environment accordingly.
2. Create a private /srv/designtaste directory writable by dtdeploy. From the
   reviewed, merged GitHub revision install hosting/release.sh as the root-owned
   executable /usr/local/sbin/designtaste-release. Review updates to this forced
   command separately. Bind a dedicated deployment public key to dtdeploy using
   `restrict,command="/usr/local/sbin/designtaste-release"` before the public key
   in authorized_keys. Grant no unrestricted shell to this key.
3. Create /etc/designtaste/production.env outside Git with read access limited
   to the administrator and deploy account. Use the variables above. For staging
   use DT_HOST with a separately approved DNS name pointing at the VPS. Leave
   OAuth disabled while verifying staging. For production DT_HOST must be
   designtaste.wtf and www must redirect to the apex. Keep new production
   secrets in a secure backup independent of Vercel.
4. In GitHub create the us-vps environment, restrict it to main and require
   deployment review. Set DT_VPS_HOST to the VPS address, DT_VPS_KNOWN_HOSTS
   to the exact OpenSSH known_hosts line verified via the provider console,
   and DT_VPS_KEY as an environment secret holding the dedicated private key.
   Use a fresh deployment key unrelated to GitHub OAuth. No provider API
   credential is required.
5. After merge approval and explicit deployment authorization, dispatch
   **Deploy approved main to US VPS** from main with its merged PR number.
   It checks the merge SHA, runs verification and requests only that SHA.
   The host obtains source from GitHub, checks main again before rollout,
   keeps the same persistent volumes and probes the internal site, revision,
   MCP and database. A failed probe requires investigation. It does not
   automatically roll back data or change DNS.
6. Verify the public HTTPS response X-Design-Revision against the GitHub
   merge SHA, follow the migration checklist above and verify after cutover.
   Monitor disk usage of releases, Git, Docker layers and records. Retain the
   last verified version for recovery and review old build artifacts before
   retiring them. DNS and old-origin retirement are independent steps.
