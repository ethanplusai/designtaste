#!/usr/bin/env node
/**
 * Curator CLI for reviewing, approving, or dismissing website submissions
 * queued in Upstash Redis via https://designtaste.wtf/submit/ after GitHub sign-in.
 *
 * Usage:
 *   npm run submissions                     List all pending submissions
 *   npm run submissions -- approve <id>     Capture screenshot, add to catalog, remove from queue
 *   npm run submissions -- dismiss <id>     Remove submission from pending queue
 */
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { CATEGORIES, safeWebsite } from "./gallery-catalog.mjs";
import { assertPublicTargetUrl } from "./capture-lib.mjs";
import { queueRemovalCommands } from "../api/curation.js";
import { PENDING_SUBMISSIONS_HASH } from "../api/submit.js";
import { terminalText } from "./terminal-text.mjs";

const ROOT = fileURLToPath(new URL("..", import.meta.url));

function loadLocalEnv() {
  for (const name of [".env.local", ".env"]) {
    const filePath = path.join(ROOT, name);
    if (!fs.existsSync(filePath)) continue;
    const text = fs.readFileSync(filePath, "utf8");
    for (const line of text.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const eq = trimmed.indexOf("=");
      if (eq === -1) continue;
      const key = trimmed.slice(0, eq).trim();
      let val = trimmed.slice(eq + 1).trim();
      if (
        (val.startsWith('"') && val.endsWith('"')) ||
        (val.startsWith("'") && val.endsWith("'"))
      ) {
        val = val.slice(1, -1);
      }
      if (!process.env[key]) process.env[key] = val;
    }
  }
}

function getRedis() {
  loadLocalEnv();
  const url = (
    process.env.KV_REST_API_URL ||
    process.env.UPSTASH_REDIS_REST_URL ||
    ""
  ).replace(/\/+$/, "");
  const token =
    process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN || "";
  if (!url || !token) {
    console.error(
      "Missing KV_REST_API_URL / KV_REST_API_TOKEN.\nRun `vercel env pull .env.local` once to load your Upstash Redis credentials locally.",
    );
    process.exit(1);
  }
  return { url, token };
}

async function redisCommands(redis, commands) {
  const res = await fetch(`${redis.url}/pipeline`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${redis.token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(commands),
  });
  if (!res.ok) {
    throw new Error(`Upstash Redis HTTP ${res.status}`);
  }
  const data = await res.json();
  if (!Array.isArray(data)) throw new Error("Invalid Redis response");
  for (const entry of data) {
    if (entry?.error) throw new Error(entry.error);
  }
  return data.map((entry) => entry?.result);
}

async function redisCommand(redis, command) {
  const [result] = await redisCommands(redis, [command]);
  return result;
}

async function fetchAllPending(redis) {
  const raw = await redisCommand(redis, ["HGETALL", PENDING_SUBMISSIONS_HASH]);
  const items = [];
  if (Array.isArray(raw)) {
    for (let i = 0; i < raw.length; i += 2) {
      const field = raw[i];
      const val = raw[i + 1];
      try {
        const parsed = JSON.parse(val);
        items.push({ ...parsed, normalizedUrl: parsed.normalizedUrl || field });
      } catch {
        // skip malformed
      }
    }
  } else if (raw && typeof raw === "object") {
    for (const [field, val] of Object.entries(raw)) {
      try {
        const parsed = JSON.parse(val);
        items.push({ ...parsed, normalizedUrl: parsed.normalizedUrl || field });
      } catch {
        // skip malformed
      }
    }
  }
  items.sort(
    (a, b) =>
      (b.votes || 1) - (a.votes || 1) ||
      String(b.submittedAt || "").localeCompare(String(a.submittedAt || "")),
  );
  return items;
}

async function main() {
  const [, , cmd = "list", arg] = process.argv;
  const redis = getRedis();
  const items = await fetchAllPending(redis);

  if (cmd === "list") {
    if (!items.length) {
      console.log("No pending submissions in the queue.");
      return;
    }
    console.log(`Pending submissions (${items.length}):\n`);
    for (const item of items) {
      const date = item.submittedAt ? item.submittedAt.slice(0, 10) : "—";
      const votes = item.votes > 1 ? ` [${item.votes} votes]` : "";
      console.log(`  ${terminalText(item.id)}${votes}  ${terminalText(item.name)} (${terminalText(item.category || "Uncategorized")}) — ${date}`);
      console.log(`    URL:  ${terminalText(item.url)}`);
      if (item.note) console.log(`    Note: ${terminalText(item.note)}`);
      console.log("");
    }
    console.log("Approve: npm run submissions -- approve <id>");
    console.log("Dismiss: npm run submissions -- dismiss <id>");
    return;
  }

  if (cmd === "dismiss" || cmd === "approve") {
    if (!arg) {
      console.error(`Usage: npm run submissions -- ${cmd} <submission-id>`);
      process.exit(1);
    }
    const target = items.find((i) => i.id === arg || i.normalizedUrl === arg);
    if (!target) {
      console.error(`Submission not found: ${arg}`);
      process.exit(1);
    }

    if (cmd === "approve") {
      const parsedUrl = safeWebsite(target.url);
      await assertPublicTargetUrl(parsedUrl.toString());
      const category = CATEGORIES.includes(target.category)
        ? target.category
        : "Product";
      const cliArgs = [
        path.join(ROOT, "scripts/capture-site.mjs"),
        "--url",
        parsedUrl.toString(),
        "--name",
        target.name || parsedUrl.hostname.replace(/^www\./, ""),
        "--category",
        category,
        "--description",
        target.note
          ? target.note.slice(0, 220)
          : `Considered web design from ${target.name || parsedUrl.hostname}.`,
        "--observation",
        target.note || "Submitted via designtaste.wtf.",
      ];
      execFileSync(process.execPath, cliArgs, { stdio: "inherit" });
    }

    await redisCommands(redis, queueRemovalCommands(target.normalizedUrl));
    console.log(
      cmd === "approve"
        ? `Approved ${terminalText(target.name)} (${terminalText(target.url)}) and removed ${terminalText(target.id)} from pending queue.`
        : `Dismissed ${terminalText(target.id)} (${terminalText(target.url)}) from pending queue.`,
    );
    return;
  }

  console.error(`Unknown command: ${cmd}\nExpected: list | approve <id> | dismiss <id>`);
  process.exit(1);
}

main().catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});
