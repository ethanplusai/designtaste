// Build an offline comparison without publishing the project's screens.
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";

const [manifest, output] = process.argv.slice(2);
if (!manifest || !output) throw new Error("Usage: node redesign.mjs manifest.json review.html");
const { task, original, options } = JSON.parse(readFileSync(manifest, "utf8"));
if (!Array.isArray(options) || !options.length) throw new Error("Provide at least one option");

function label(value) {
  if (typeof value !== "string" || !value.trim()) throw new Error("Provide a task and labels");
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

function screenshot(file) {
  if (typeof file !== "string" || !file) throw new Error("Each direction needs desktop and phone screenshots");
  const bytes = readFileSync(resolve(dirname(manifest), file));
  const mime = bytes.subarray(0, 8).equals(Buffer.from("89504e470d0a1a0a", "hex"))
    ? "png" : bytes.subarray(0, 3).equals(Buffer.from([255, 216, 255])) ? "jpeg" : null;
  if (!mime) throw new Error("Use PNG or JPEG screenshots");
  return "data:image/" + mime + ";base64," + bytes.toString("base64");
}

const entries = [original, ...options];
const views = ["Desktop", "Phone"];
if (entries.some(entry => entry?.action)) views.push("After action");

function card(entry, index) {
  const name = label(entry?.label);
  const letter = index ? String(index) : "Original";
  const screens = views.map((view, i) => {
    const file = [entry.desktop, entry.phone, entry.action][i];
    const body = i === 2 && !file
      ? "<p>No action capture provided.</p>"
      : `<button class="zoom" aria-label="Enlarge ${name} on ${view}"><img alt="${name} · ${view}" src="${screenshot(file)}"></button>`;
    return `<div data-screen="${i}" ${i ? "hidden" : ""}>${body}</div>`;
  }).join("");
  return `<article><h2>${index ? letter + " · " : ""}${name}</h2>${screens}
    <button class="pick" aria-pressed="false">${index ? "Choose " + letter : "Keep original"}</button></article>`;
}

const html = `<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'; script-src 'unsafe-inline'">
<title>DesignTaste Redesign</title>
<style>
*{box-sizing:border-box}body{background:#f6f6f3;color:#20221d;font:16px/1.45 system-ui;margin:auto;max-width:1680px;padding:3vw}
header,nav{display:flex;gap:10px;align-items:center;flex-wrap:wrap}header{justify-content:space-between}
strong{font-size:20px;letter-spacing:-.04em}strong span{color:#6241ac}
h1{font-size:clamp(24px,3vw,42px);letter-spacing:-.04em;margin:30px 0 6px;line-height:1.1}
h2{font-size:17px;overflow-wrap:anywhere}p{color:#555852}
main{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:24px}
main.phone{grid-template-columns:repeat(auto-fit,minmax(min(280px,100%),1fr))}
button{cursor:pointer;font:inherit;color:inherit;background:white;border:1px solid #cbccc7;border-radius:9px;padding:8px 14px}
button[aria-pressed=true]{background:#332451;color:white}button:focus-visible{outline:3px solid #8051de;outline-offset:2px}
.zoom{width:100%;display:block;padding:0;overflow:hidden;cursor:zoom-in}img{display:block;width:100%}
.pick{margin-top:10px}dialog{padding:0;border:0;max-width:98vw;max-height:96vh}dialog::backdrop{background:#14151cce}
dialog img{width:auto;max-width:100%}dialog button{position:sticky;top:6px;margin:6px}
@media(max-width:740px){main{grid-template-columns:minmax(0,1fr)}}
</style>
<header><strong>DesignTaste <span>Redesign</span></strong><nav aria-label="View">
${views.map((name,i) => `<button aria-pressed="${i === 0}">${name}</button>`).join("")}</nav></header>
<h1>${label(task)}</h1>
<p role="status">Enlarge a screenshot to inspect it. Choose a direction and send your pick in chat.</p>
<main>${entries.map(card).join("")}</main>
<dialog aria-label="Screenshot"><button>Close</button><img alt=""></dialog>
<script>
const all = selector => Array.from(document.querySelectorAll(selector));
const dialog = document.querySelector("dialog");
const preview = dialog.querySelector("img");
dialog.querySelector("button").onclick = () => dialog.close();
for (const button of all(".zoom")) button.onclick = () => {
  preview.src = button.firstElementChild.src;
  preview.alt = button.firstElementChild.alt;
  dialog.showModal();
  dialog.scrollTop = 0;
};
for (const group of ["nav button", ".pick"]) {
  const buttons = all(group);
  buttons.forEach((button, index) => button.onclick = () => {
    for (const other of buttons) other.setAttribute("aria-pressed", String(other === button));
    if (group === ".pick") {
      const name = button.closest("article").querySelector("h2").textContent;
      document.querySelector("[role=status]").textContent = "Send this choice in chat: " + (index ? name : "Keep the original");
    } else {
      document.querySelector("main").classList.toggle("phone", index === 1);
      for (const screen of all("[data-screen]")) screen.hidden = Number(screen.dataset.screen) !== index;
    }
  });
}
</script></html>`;
writeFileSync(output, html, { flag: "wx" });
