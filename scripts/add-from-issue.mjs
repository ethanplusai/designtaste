import { execFileSync } from "node:child_process";
import { CATEGORIES, safeWebsite } from "./gallery-catalog.mjs";
import { assertPublicTargetUrl } from "./capture-lib.mjs";

const issueNumber = process.argv[2];
if (!issueNumber || !/^\d+$/.test(issueNumber)) {
  console.error("Usage: npm run site:from-issue -- <issue-number>");
  process.exit(1);
}

const raw = execFileSync(
  "gh",
  ["issue", "view", issueNumber, "--json", "title,body,url"],
  { encoding: "utf8" },
);
const issue = JSON.parse(raw);

const extract = (label) => {
  const m = issue.body.match(new RegExp(`\\*\\*${label}\\*\\*:\\s*(.+)`, "i"));
  return m ? m[1].trim() : "";
};

const rawUrl = extract("URL");
if (!rawUrl) {
  throw new Error(`Could not find **URL**: in issue #${issueNumber}`);
}
const parsedUrl = safeWebsite(rawUrl);
await assertPublicTargetUrl(parsedUrl.toString());
const url = parsedUrl.toString();
const name = extract("Name") || parsedUrl.hostname.replace(/^www\./, "");
const suggestedCat = extract("Suggested category");
const category = CATEGORIES.includes(suggestedCat) ? suggestedCat : "Product";
const note = extract("Why it stood out");

const cliArgs = [
  "scripts/capture-site.mjs",
  "--url",
  url,
  "--name",
  name,
  "--category",
  category,
  "--description",
  note ? note.slice(0, 220) : `Considered web design from ${name}.`,
  "--observation",
  note || `Submitted via designtaste.wtf (${issue.url}).`,
];

execFileSync(process.execPath, cliArgs, { stdio: "inherit" });
