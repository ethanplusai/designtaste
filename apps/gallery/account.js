const root = document.querySelector("#studio");
const profile = new URLSearchParams(location.search).get("profile");
let pin = new URLSearchParams(location.search).get("pin");
const member = document.cookie.split(/; */).includes("__Host-member=1");
const login =
  '<a class="btn btn-primary" href="/api/account/?login">Continue with GitHub</a>';
const esc = (v) =>
  String(v ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
let me,
  catalog = [],
  tab = pin && !profile ? "boards" : "work",
  boardKey = "",
  pending = Promise.resolve();
const owner = () => me && profile === null;
const path = (id) => "/account/?profile=" + encodeURIComponent(id);
const link = (url, title) =>
  `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer nofollow ugc">${esc(title)}</a>`;
const btn = (action, label, key = "") =>
  `<button type="button" class="btn btn-ghost btn-sm" data-do="${action}" data-key="${esc(key)}">${esc(label)}</button>`;
const submit = (label) =>
  `<button class="btn btn-primary btn-sm">${label}</button>`;
const input = (label, name, max, value = "", type = "text", required = false) =>
  `<label>${label}<input type="${type}" name="${name}" maxlength="${max}" value="${esc(value)}" ${required ? "required" : ""}></label>`;
function welcome(message = "") {
  if (root)
    root.innerHTML = `<div class="dt-intro"><span class="eyebrow">Free account</span><h1>Your corner of DesignTaste</h1><p>Keep private boards, collect inspiration and publish your work. Your profile starts private.</p>${message ? `<p role="alert">${esc(message)}</p>` : ""}${login}</div>`;
}
async function api(query = "", data) {
  const r = await fetch(
    "/api/account/" + query,
    data
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(data),
        }
      : {},
  );
  const a = await r.json();
  if (!r.ok) {
    if (r.status === 401)
      document.cookie = "__Host-member=; Secure; Path=/; Max-Age=0";
    throw Error(a.message || "Unable to load account.");
  }
  return a;
}
function notice(msg) {
  let p = document.getElementById("dt-flash");
  if (!p) {
    p = document.createElement("p");
    p.id = "dt-flash";
    p.role = "alert";
    document.body.append(p);
  }
  p.textContent = msg;
  clearTimeout(notice.timer);
  notice.timer = setTimeout(() => p.remove(), 5500);
}
function sync() {
  dispatchEvent(new CustomEvent("dt-loaded", { detail: me.likes }));
}
// Browser saves may belong to someone else on a shared device. Only copy
// reviewed IDs, and keep the signed-out collection intact.
function storedIds(key) {
  try {
    const ids = JSON.parse(localStorage.getItem(key));
    if (Array.isArray(ids)) return new Set(ids.filter((id) => typeof id === "string"));
  } catch {}
  return new Set();
}
const importKey = () => "designtaste:imported:" + me.id;
function missingSaves() {
  const ids = storedIds("designtaste:saved");
  for (const id of me.likes) ids.delete(id);
  for (const id of storedIds(importKey())) ids.delete(id);
  return ids;
}
function browserSaves() {
  const ids = missingSaves();
  const sites = catalog.filter((site) => ids.has(site.id));
  if (!sites.length) return "";
  return `<details id="browser-saves" ${location.hash === "#browser-saves" ? "open" : ""}>
    <summary>Review ${sites.length} browser save${sites.length === 1 ? "" : "s"}</summary>
    <p>${sites.map((site) => esc(site.name)).join(" · ")}</p>
    <p>${me.public ? "These likes will appear on your public profile." : "Only you can see these likes unless you make your profile public."} The originals stay in this browser.</p>
    ${btn("import", "Add to @" + me.login + "’s likes", JSON.stringify(sites.map((site) => site.id)))}
  </details>`;
}
function change(data) {
  pending = pending.then(async () => {
    try {
      // Resolve a reviewed import after earlier account changes finish.
      if (typeof data === "function") data = data();
      const next = await api("", { ...data, id: me.id, version: me.version });
      if (data.action === "logout") {
        location.replace("/");
        return;
      }
      me = next;
      if (data.action === "profile") {
        document.querySelector("#dt-menu strong").textContent = me.name;
        document.querySelector(".dt-avatar span").textContent = Array.from(me.name)[0];
      }
      if (data.action === "board") boardKey = me.boards[0].key;
      if (pin && ["board", "pin"].includes(data.action)) {
        pin = null;
        history.replaceState(null, "", "/account/");
      }
      if (data.action !== "likes") {
        sync();
        if (owner() && root) render(me);
        notice("Saved");
      }
      return true;
    } catch (e) {
      sync();
      notice(e.message);
    }
  });
  return pending;
}
function cards(ids, board) {
  return `<div class="dt-grid">${ids
    .map((id) => {
      const s = catalog.find((x) => x.id === id);
      if (!s) return "";
      return `<article><a href="/sites/${esc(id)}/"><img loading="lazy" alt="" src="/images/${esc(id)}-thumb.jpg">${esc(s.name)}</a>${board ? btn("unpin", "Remove", id) : owner() ? btn("unlike", "Unlike", id) : ""}</article>`;
    })
    .join("")}</div>`;
}
function boards(a) {
  const b = a.boards.find((x) => x.key === boardKey) || a.boards[0];
  boardKey = b?.key || "";
  const selected = catalog.find((s) => s.id === pin);
  return `${selected ? `<h2>Save ${esc(selected.name)} to a private board</h2>` : ""}<p>Only you can see these boards. Adding a site here won’t like it or share it.</p>
 <form data-task="board" class="dt-row">${input("New board", "name", 60, "", "text", true)}${submit(selected ? "Create board and save" : "Create board")}</form>
 <div class="dt-row">${a.boards.map((x) => btn("choose", x.name + " · " + x.ids.length, x.key)).join("")}</div>
 ${
   b
     ? `<div class="dt-row"><h2>${esc(b.name)}</h2>${btn("boards", "Delete board", b.key)}</div>
 <form class="dt-row" data-task="pin"><label>Add from library<select name="site" required><option value="">Choose a website</option>${catalog
   .filter((s) => !b.ids.includes(s.id))
   .sort((x, y) => x.name.localeCompare(y.name))
   .map(
     (s) =>
       `<option value="${esc(s.id)}" ${s.id === pin ? "selected" : ""}>${esc(s.name)}</option>`,
   )
   .join(
     "",
   )}</select></label>${submit("Add to board")}</form>${cards(b.ids, b)}`
     : ""
 }`;
}
function entries(a, kind) {
  const work = kind === "work";
  return `${
    owner()
      ? `<p>${work ? "Work is always public, even when your profile is private." : "Likes and outside links follow your profile visibility. They stay separate from private boards."}</p>
 <details><summary>${work ? "Publish a project" : "Add outside inspiration"}</summary>
 <form data-task="${kind}">${input("Title", "name", 100, "", "text", true)}${input("Website (https://)", "url", 500, "", "url", true)}${input(work ? "What did you make?" : "What caught your eye?", "note", 240)}
 ${work ? '<label><input type="checkbox" required name="confirmed"> I confirm this is my own work and agree to publish it publicly.</label>' : ""}
 ${submit(work ? "Publish work" : "Save inspiration")}</form></details>`
      : ""
  }
 <div class="dt-grid">${a[kind].map((x) => `<article><small>${esc(new URL(x.url).hostname)}</small><h2>${link(x.url, x.name)}</h2><p>${esc(x.note)}</p>${owner() ? btn(kind, work ? "Unpublish" : "Remove", x.key) : ""}</article>`).join("")}</div>
 ${work ? (a.work.length ? "" : "<p>No projects published yet.</p>") : `<h2>Library likes</h2>${a.likes.length ? cards(a.likes) : '<p>No likes yet. <a href="/">Explore the library</a></p>'}`}`;
}
function render(a) {
  if (!a.id) {
    root.innerHTML = "<h1>Published work</h1>" + entries(a, "work");
    return;
  }
  const tabs = [
    ["work", "Work", a.work.length],
    ["links", "Inspiration", a.likes.length + a.links.length],
  ];
  if (owner()) tabs.push(["boards", "Private boards", a.boards.length]);
  root.innerHTML = `<div class="dt-head"><img width="88" height="88" src="https://avatars.githubusercontent.com/u/${esc(a.id)}?s=176" alt=""><div>
 <span class="eyebrow">${owner() && !a.public ? '<svg aria-hidden="true" width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4"><rect x="2.75" y="6.75" width="10.5" height="8" rx="2"/><path d="M5 6.75V4.5a3 3 0 0 1 6 0v2.25"/></svg>' : ""}${owner() ? (a.public ? "Public profile" : "Private profile") : "Designer"}</span>
 <h1>${esc(a.name)}</h1><p>${esc(a.bio)}</p><div class="dt-row">${link("https://github.com/" + encodeURIComponent(a.login), "@" + a.login)} ${esc(a.location)} ${a.url ? link(a.url, new URL(a.url).hostname) : ""}</div></div></div>
 ${
   owner()
     ? `<div class="dt-row"><details class="dt-edit"><summary><svg aria-hidden="true" width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"><path d="M2 14l.8-3.5 8.7-8.7a1.9 1.9 0 0 1 2.7 2.7l-8.7 8.7zM10 3.5 12.5 6"/></svg>Edit profile</summary>
 <form data-task="profile">${input("Display name", "name", 80, a.name, "text", true)}${input("Bio", "bio", 240, a.bio)}${input("Location", "location", 80, a.location)}${input("Website (https://)", "url", 500, a.url, "url")}
 <label><input type="checkbox" name="public" ${a.public ? "checked" : ""}> Public profile · show my GitHub identity, profile details, likes and outside inspiration</label>
 <p>Boards stay private. Published work stays public.</p>${submit("Save profile")}</form></details>
 ${a.public || a.work.length ? `<a href="${path(a.id)}">View public ${a.public ? "profile" : "work"}</a>${btn("copy", "Copy link")}` : ""}${btn("access", "MCP access")}${btn("logout", "Sign out")}</div>`
     : ""
 }
 ${owner() ? browserSaves() : ""}
 <div class="dt-tabs">${tabs.map(([key, label, n]) => `<button data-do="tab" data-key="${key}" aria-pressed="${key === tab}">${label} <small>${n}</small></button>`).join("")}</div>
 ${tab === "boards" ? boards(a) : entries(a, tab)}`;
}
let shown;
root?.addEventListener("click", async (e) => {
  const el = e.target.closest("[data-do]");
  if (!el) return;
  const { do: action, key } = el.dataset;
  if (action === "tab") {
    tab = key;
    render(owner() ? me : shown);
    return;
  }
  if (!owner()) return;
  if (action === "import") {
    el.disabled = true;
    const ids = JSON.parse(key);
    const wasPublic = me.public;
    const ok = await change(() => {
      if (me.public !== wasPublic) throw Error("Profile visibility changed. Review your saves again.");
      return { action: "likes", ids: [...new Set([...me.likes, ...ids])] };
    });
    if (!ok) {
      el.disabled = false;
      return;
    }
    // Remember successful imports so removing a like does not prompt again.
    try {
      const imported = storedIds(importKey());
      for (const id of ids) imported.add(id);
      localStorage.setItem(importKey(), JSON.stringify([...imported]));
    } catch {}
    sync();
    tab = "links";
    render(me);
    notice("Browser saves added to Inspiration");
    return;
  }
  if (action === "access") return accessDialog();
  if (action === "copy") {
    try {
      await navigator.clipboard.writeText(location.origin + path(me.id));
      notice("Link copied");
    } catch {
      notice("Open the public view to copy its address.");
    }
    return;
  }
  if (action === "logout") return change({ action });
  if (action === "choose") {
    boardKey = key;
    render(me);
    return;
  }
  if (action === "unpin")
    return change({ action: "pin", key: boardKey, site: key });
  if (action === "unlike") {
    await change({ action: "likes", ids: me.likes.filter((x) => x !== key) });
    sync();
    render(me);
    return;
  }
  if (confirm(el.textContent + "?"))
    change({ action: "remove", section: action, key });
});
root?.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!owner()) return;
  const f = e.target,
    data = Object.fromEntries(new FormData(f));
  e.submitter.disabled = true;
  await change({
    ...data,
    action: f.dataset.task,
    site: f.dataset.task === "board" ? pin : data.site,
    key: boardKey,
    confirmed: data.confirmed === "on",
    public: data.public === "on",
  });
  e.submitter.disabled = false;
});
function memberMenu() {
  const link = document.querySelector(".dt-member");
  const wrap = document.createElement("div");
  wrap.className = "dt-account";
  link.replaceWith(wrap);
  link.classList.add("dt-avatar");
  link.setAttribute("aria-label", "Profile");
  link.innerHTML = `<span aria-hidden="true">${esc(Array.from(me.name)[0])}</span>
    <img width="32" height="32" src="https://avatars.githubusercontent.com/u/${esc(me.id)}?s=176" alt="">`;
  const avatar = link.querySelector("img");
  avatar.addEventListener("error", () => avatar.remove());
  wrap.innerHTML = `
    <button class="dt-toggle" type="button" aria-label="Account menu" aria-expanded="false" aria-controls="dt-menu">
      <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="m4 6 4 4 4-4"/></svg>
    </button>
    <nav id="dt-menu" aria-label="Account" inert>
      <a href="/account/"><strong>${esc(me.name)}</strong><span>@${esc(me.login)}</span></a>
      <a href="/account/?action=profile">Edit profile</a>
      <a href="/account/?action=work">Add work</a>
      <a href="/account/?action=links">Add inspiration</a>
      <a href="/account/?action=boards">Private boards</a>
      <button type="button" data-access>MCP access</button>
      <button type="button" data-logout>Sign out</button>
    </nav>`;
  wrap.prepend(link);
  const toggle = wrap.querySelector(".dt-toggle");
  const panel = wrap.querySelector("nav");
  let timer;
  function expand(open) {
    clearTimeout(timer);
    toggle.setAttribute("aria-expanded", String(open));
    panel.toggleAttribute("inert", !open);
  }
  wrap.addEventListener("pointerenter", (event) => {
    if (event.pointerType === "mouse") expand(true);
  });
  wrap.addEventListener("pointerleave", (event) => {
    if (event.pointerType === "mouse" && !panel.contains(document.activeElement))
      timer = setTimeout(() => expand(false), 170);
  });
  toggle.onclick = () => expand(panel.hasAttribute("inert"));
  wrap.addEventListener("keydown", (event) => {
    if (event.key === "ArrowDown" && !panel.contains(event.target)) {
      event.preventDefault();
      expand(true);
      panel.querySelector("a").focus();
    }
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !panel.hasAttribute("inert")) {
      if (wrap.contains(document.activeElement)) toggle.focus();
      expand(false);
    }
  });
  document.addEventListener("pointerdown", (event) => {
    if (!wrap.contains(event.target)) expand(false);
  });
  wrap.addEventListener("focusout", (event) => {
    if (!wrap.contains(event.relatedTarget)) expand(false);
  });
  panel.querySelector("[data-access]").onclick = () => {
    toggle.focus();
    expand(false);
    accessDialog();
  };
  panel.querySelector("[data-logout]").onclick = () => {
    expand(false);
    change({ action: "logout" });
  };
}

function openShortcut(action) {
  if (!owner() || !["profile", "links", "work", "boards"].includes(action)) return;
  const form = root.querySelector(`form[data-task="${action === "boards" ? "board" : action}"]`);
  const details = form.closest("details");
  if (details) details.open = true;
  form.querySelector("input").focus({ preventScroll: true });
  form.scrollIntoView?.({ block: "nearest" });
  history.replaceState(null, "", "/account/");
}

function boardPicker() {
  const hearts = document.querySelectorAll("[data-save-id]");
  if (!hearts.length) return;
  const panel = document.createElement("dialog");
  panel.id = "dt-picker";
  panel.setAttribute("aria-label", "Private boards");
  document.body.append(panel);
  let trigger, site;
  function position() {
    const rect = trigger.getBoundingClientRect();
    const top = rect.bottom + 6;
    const height = panel.offsetHeight;
    panel.style.left = Math.max(10, Math.min(innerWidth - panel.offsetWidth - 10, rect.right - panel.offsetWidth)) + "px";
    panel.style.top = Math.max(10, top + height < innerHeight ? top : rect.top - height - 6) + "px";
  }
  function close() {
    if (!panel.open) return;
    trigger.setAttribute("aria-expanded","false");
    panel.close();
    trigger.focus({preventScroll:true});
  }
  function draw() {
    panel.innerHTML = `<header>Private boards<button type="button" aria-label="Close" data-close>×</button></header>
    <div class="dt-choices">${me.boards.map(b => `<button type="button" aria-pressed="${b.ids.includes(site)}" data-board="${esc(b.key)}"><span>${esc(b.name)}</span><small>${b.ids.length}</small></button>`).join("")}</div>
    <form><input required maxlength="60" aria-label="New board name" placeholder="New board name"><button>Create</button></form>
    <p role="status">Private saves don’t change your likes.</p>`;
    panel.querySelector("[data-close]").onclick = close;
    for (const choice of panel.querySelectorAll("[data-board]")) {
      choice.onclick = () => save({action:"pin",key:choice.dataset.board,site});
    }
    panel.querySelector("form").onsubmit = (event) => {
      event.preventDefault();
      const name = panel.querySelector("input").value.trim();
      if (name) save({action:"board",name,site});
    };
  }
  async function save(data) {
    if (panel.inert) return;
    panel.inert = true;
    const anchor = trigger;
    const ok = await change(data);
    panel.inert = false;
    if (!panel.open || anchor !== trigger) return;
    if (!ok) {
      panel.querySelector("p").textContent = document.querySelector("#dt-flash")?.textContent || "Try again.";
      return;
    }
    const board = data.key ? me.boards.find(b=>b.key===data.key) : me.boards[0];
    draw();
    position();
    panel.querySelector("p").textContent = (board.ids.includes(site) ? "Saved to " : "Removed from ") + board.name;
    [...panel.querySelectorAll("[data-board]")].find(b=>b.dataset.board===board.key)?.focus();
  }
  panel.oncancel = e => { e.preventDefault(); close(); };
  panel.onclick = e => {
    if (e.target !== panel) return;
    const box = panel.getBoundingClientRect();
    if (e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom) close();
  };
  addEventListener("resize",()=>{ if(panel.open) position(); });
  addEventListener("scroll",()=>{ if(panel.open) position(); },{passive:true});
  for (const heart of hearts) {
    const group = document.createElement("span");
    group.className = "dt-save" + (heart.classList.contains("save-btn") ? " dt-overlay" : "");
    const toggle = document.createElement("button");
    toggle.type = "button";
    toggle.title = "Save to private boards";
    toggle.setAttribute("aria-label", toggle.title + " · " + heart.dataset.saveId);
    toggle.setAttribute("aria-expanded","false");
    toggle.setAttribute("aria-haspopup","dialog");
    toggle.setAttribute("aria-controls",panel.id);
    toggle.innerHTML = '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="m4 6 4 4 4-4"/></svg>';
    heart.replaceWith(group);
    group.append(heart,toggle);
    toggle.onclick = () => {
      trigger = toggle;
      site = heart.dataset.saveId;
      draw();
      toggle.setAttribute("aria-expanded","true");
      panel.showModal();
      position();
      panel.querySelector("[data-board],input").focus({preventScroll:true});
    };
  }
}

async function start() {
  if (root && profile === null && !member)
    welcome(
      location.search.includes("error")
        ? "Sign-in didn’t finish. Please try again."
        : "",
    );
  if (member) {
    try {
      me = await api();
      boardPicker();
      memberMenu();
      document
        .querySelectorAll("[data-login]")
        .forEach((x) => (x.hidden = true));
      document
        .querySelectorAll("[data-submit-form]")
        .forEach((x) => (x.hidden = false));
      const note = document.querySelector("#saved-browser-note");
      if (note) {
        note.textContent = me.public
          ? "Liked on your public profile"
          : "Liked on your private profile";
        const missing = missingSaves();
        if (missing.size && [...document.querySelectorAll("[data-save-id]")].some((el) => missing.has(el.dataset.saveId))) {
          const review = document.createElement("a");
          review.href = "/account/#browser-saves";
          review.textContent = "Review browser saves";
          note.replaceChildren(review);
        }
      }
      addEventListener("dt-likes", (e) =>
        change({ action: "likes", ids: e.detail }),
      );
      sync();
    } catch (e) {
      notice(e.message);
      if (profile === null) welcome(e.message);
    }
  }
  if (!root || (!me && profile === null)) return;
  try {
    shown =
      profile === null
        ? me
        : await api("?profile=" + encodeURIComponent(profile));
    if (shown.id) catalog = await (await fetch("/account-sites.json")).json();
    if (!catalog.some((s) => s.id === pin)) pin = null;
    const action = new URLSearchParams(location.search).get("action");
    if (owner() && ["boards", "links", "work"].includes(action)) tab = action;
    render(shown);
    if (location.hash === "#browser-saves")
      root.querySelector("#browser-saves")?.scrollIntoView?.({ block: "center" });
    openShortcut(action);
  } catch (e) {
    root.textContent = e.message;
  }
}
start();
addEventListener("pageshow", (e) => {
  if (e.persisted && (member || root)) location.reload();
});

async function accessDialog() {
  const dialog = document.createElement("dialog");
  dialog.className = "submit-dialog";
  dialog.setAttribute("aria-label", "MCP access");
  dialog.innerHTML = `<div style="padding:24px;color:var(--text);background:var(--bg-raised)">
 <h2>MCP access</h2>
 <p>Use a DesignTaste token in your AI client for public references and shared lists. It cannot read private boards or edit your profile.</p>
 <p>60 messages per minute · 1,000 per UTC day · 90 days per token</p>
 <div role="status"></div>
 <p><a href="/mcp/" target="_blank" rel="noopener">Setup instructions</a></p>
 <button class="btn btn-ghost btn-sm" type="button">Close</button></div>`;
  document.body.append(dialog);
  const status = dialog.querySelector("[role=status]");
  dialog.querySelector("button").onclick = () => dialog.close();
  dialog.onclose = () => dialog.remove();
  dialog.showModal();
  async function send(operation) {
    status.textContent = "Checking access…";
    try {
      const data = await api("", { action: "mcp", id: me.id, operation });
      if (!dialog.open) return;
      if (data.token) {
        status.innerHTML =
          '<p>Copy this token now. It is shown once. Keep it out of prompts, URLs and source control.</p><input aria-label="MCP token" readonly type="password" autocomplete="off"><button class="btn btn-primary btn-sm">Copy token</button>';
        const field = status.querySelector("input"),
          copy = status.querySelector("button");
        field.value = data.token;
        copy.onclick = async () => {
          try {
            await navigator.clipboard.writeText(field.value);
            copy.textContent = "Copied";
          } catch {
            field.type = "text";
            field.select();
            copy.textContent = "Copy selection manually";
          }
        };
        return;
      }
      status.innerHTML = data.active
        ? '<p>Token active. Disconnecting stops access for every client using it.</p><button class="btn btn-ghost btn-sm">Disconnect token</button>'
        : '<button class="btn btn-primary btn-sm">Create MCP token</button>';
      status.querySelector("button").onclick = () => {
        if (
          !data.active ||
          confirm("Disconnect your current MCP token from all clients?")
        )
          send(data.active ? "disconnect" : "connect");
      };
    } catch (e) {
      status.textContent = e.message;
    }
  }
  await send("status");
}
