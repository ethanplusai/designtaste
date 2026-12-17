#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
# Isolated project, no host ports or production state.
export DT_REVISION=local-test
export DT_STORE_TOKEN=local-smoke-test-only
compose() {
  docker compose -p "dtcheck12" -f hosting/compose.yaml -f hosting/smoke.yaml "$@"
}
if [ -n "$(compose ps -aq)" ]; then
  echo "Test stack already exists. Refusing to replace it." >&2
  exit 1
fi
trap 'compose down -v' EXIT
compose up -d --build

compose exec -T api node --input-type=module < hosting/readiness.mjs
compose exec -T api node --input-type=module < hosting/smoke.mjs
compose stop api
compose exec -T web sh -ec '
  wget -qO- http://127.0.0.1/ | grep -q subframe
  wget -qO- http://127.0.0.1/images/subframe-thumb.jpg >/dev/null
  wget -SO- http://127.0.0.1/api/mcp/ 2>&1 | grep -q "405 Method Not Allowed"
  echo "Gallery, images and MCP GET still respond with API offline"
'
