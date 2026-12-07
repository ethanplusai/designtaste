#!/usr/bin/env bash
# Runs the design-taste eval cases with `claude plugin eval`, against the live DesignTaste MCP.
# Builds a small temporary plugin from the skill and the catalog's MCP entry, so only this skill
# loads. Extra arguments pass through, for example: --case away-build --runs 3
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
repo="$(cd "$here/../.." && pwd)"
work="$(mktemp -d)"
trap 'chmod -R u+rwX "$work" 2>/dev/null; rm -rf "$work"' EXIT
mkdir -p "$work/.claude-plugin" "$work/skills"
node -e '
const c = require(process.argv[1]).plugins.find((p) => p.name === "design-taste");
process.stdout.write(JSON.stringify({ name: "design-taste", mcpServers: c.mcpServers }));
' "$repo/.claude-plugin/marketplace.json" > "$work/.claude-plugin/plugin.json"
cp -R "$repo/skills/design-taste" "$work/skills/"
cp -R "$here/evals" "$work/evals"
mkdir -p "$here/results"
tools=(Write Edit Bash)
for t in search_sites find_similar_sites get_site discover_random list_categories get_saved_list create_saved_list; do
  tools+=("mcp__plugin_design-taste_designtaste__$t")
done
claude plugin eval "$work" --mocks off --allow-tools "${tools[@]}" --judge-model sonnet \
  --json "$here/results/latest.json" "$@"
