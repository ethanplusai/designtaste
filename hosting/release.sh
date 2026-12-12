#!/bin/bash
# Installed outside the checkout as the SSH forced command on the dedicated host.
set -euo pipefail
sha=${SSH_ORIGINAL_COMMAND:-}
[[ $sha =~ ^[0-9a-f]{40}$ ]] || exit 64
cd /srv/designtaste
exec 9>release.lock
flock -n 9 || exit 75
repository=https://github.com/ethanplusai/designtaste.git
git init -q --bare source.git
git --git-dir=source.git fetch --quiet --depth=1 "$repository" refs/heads/main
test "$(git --git-dir=source.git rev-parse FETCH_HEAD)" = "$sha"
# A checkout of tracked files only, never including production .env files.
mkdir -p releases
release=$(mktemp -d "releases/$sha.XXXXXX")
git --git-dir=source.git archive "$sha" | tar -x -C "$release"
compose() {
  DT_REVISION="$sha" docker compose -p designtaste --env-file /etc/designtaste/production.env \
    -f "$release/hosting/compose.yaml" "$@"
}
compose config --quiet
compose build
# Refuse a superseded build. Do not stop the active stack on build failure.
test "$(git ls-remote "$repository" refs/heads/main | cut -f1)" = "$sha"
compose up -d --no-build --wait --wait-timeout 120
compose exec -T api node --input-type=module < "$release/hosting/readiness.mjs"
printf '%s\n' "$sha" > verified-revision
