import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile, stat } from "node:fs/promises";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const readJson = async (p) => JSON.parse(await readFile(join(root, p), "utf8"));
const exists = (p) => stat(p).then(() => true, () => false);

// The same files serve `npx skills add ethanplusai/designtaste` and the Claude Code
// plugin marketplace, so a broken path here breaks installs for everyone.
test("skills marketplace, plugin manifest and SKILL.md files are valid and agree", async () => {
  const market = await readJson(".claude-plugin/marketplace.json");
  assert.equal(market.name, "designtaste");
  assert.ok(market.owner?.name);
  assert.ok(market.plugins.length >= 1);

  for (const entry of market.plugins) {
    assert.match(entry.source, /^\.\/plugins\/[a-z0-9-]+$/, "plugins live under plugins/ so installs skip the screenshots");
    const pluginDir = join(root, entry.source);
    const manifest = await readJson(join(entry.source, ".claude-plugin/plugin.json"));
    assert.equal(manifest.name, entry.name, "marketplace entry and plugin.json names must match");

    for (const skillPath of entry.skills ?? []) {
      const skillDir = join(pluginDir, skillPath);
      const md = await readFile(join(skillDir, "SKILL.md"), "utf8");
      const front = md.match(/^---\n([\s\S]*?)\n---\n/);
      assert.ok(front, `${skillPath}/SKILL.md needs YAML frontmatter`);
      const name = front[1].match(/^name:\s*(.+)$/m)?.[1].trim();
      const description = front[1].match(/^description:\s*(.+)$/m)?.[1].trim();
      assert.equal(name, skillDir.split("/").pop(), "skill name must match its folder");
      assert.match(name, /^[a-z0-9]+(-[a-z0-9]+)*$/);
      assert.ok(description && description.length <= 1024, "description is required and at most 1024 characters");

      for (const [, link] of md.matchAll(/\]\(((?!https?:|#)[^)]+)\)/g)) {
        assert.ok(await exists(join(skillDir, link)), `broken link in ${skillPath}/SKILL.md: ${link}`);
      }
    }

    for (const server of Object.values(manifest.mcpServers ?? {})) {
      assert.equal(server.url, "https://designtaste.wtf/api/mcp/");
    }
  }
});
