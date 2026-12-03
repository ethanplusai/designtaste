import test from "node:test";
import assert from "node:assert/strict";
import {
  mkdtemp,
  mkdir,
  writeFile,
  readFile,
  copyFile,
  symlink,
  readdir,
  rm,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import sharp from "sharp";

test("submission CLI creates a valid entry and preserves the catalog on invalid or duplicate submissions", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "dt-submission-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  await mkdir(join(dir, "scripts"));
  await mkdir(join(dir, "apps/gallery"), { recursive: true });
  await symlink(resolve("node_modules"), join(dir, "node_modules"), "dir");
  for (const name of ["add-gallery-site.mjs", "gallery-catalog.mjs"])
    await copyFile("scripts/" + name, join(dir, "scripts", name));
  const catalog = join(dir, "apps/gallery/sites.json");
  await writeFile(catalog, "[]");
  const input = join(dir, "input.png");
  await sharp({
    create: { width: 1280, height: 900, channels: 3, background: "#fafafa" },
  })
    .png()
    .toFile(input);
  const base = [
    "--name",
    "Example",
    "--url",
    "https://example.com/",
    "--category",
    "AI tools",
    "--image",
    input,
    "--description",
    "A test website.",
    "--observation",
    "A clear hierarchy.",
    "--credit",
    "Example",
    "--date",
    "2026-11-18",
  ];
  const run = (extra) =>
    spawnSync(
      process.execPath,
      [join(dir, "scripts/add-gallery-site.mjs"), ...base, ...extra],
      { encoding: "utf8" },
    );
  const first = run(["--id", "example"]);
  assert.equal(first.status, 0, first.stderr);
  const saved = await readFile(catalog, "utf8"),
    entry = JSON.parse(saved)[0];
  assert.equal(entry.id, "example");
  assert.equal(entry.imageDimensions.width, 1280);
  assert.match(entry.captureSha256, /^[a-f0-9]{64}$/);
  assert.notEqual(
    run(["--id", "second", "--url", "https://www.example.com/"]).status,
    0,
  );
  assert.notEqual(
    run([
      "--id",
      "bad",
      "--url",
      "https://other.example/",
      "--description",
      "x".repeat(241),
    ]).status,
    0,
  );
  assert.notEqual(run(["--id", "example"]).status, 0);
  assert.equal(await readFile(catalog, "utf8"), saved);
  assert.deepEqual(await readdir(join(dir, "apps/gallery/assets")), [
    "example.jpg",
  ]);
});
