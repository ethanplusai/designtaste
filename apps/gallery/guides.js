const root = document.querySelector(".gd");
// A cyclic offset keeps every slot unique, even when the grid reflows.
const offset = Math.floor(Math.random() * 360);
for (const el of root.querySelectorAll("[data-art]")) {
  const slot = (Number(el.dataset.art) + offset) % 360;
  el.style.setProperty("--x", ((slot % 18) * 100) / 17 + "%");
  el.style.setProperty("--y", (Math.floor(slot / 18) * 100) / 19 + "%");
}
// Fit the actual glyph advances once. Container units handle later resizes.
const measure = document.createElement("canvas").getContext("2d");
document.fonts.ready.then(() => {
  for (const el of root.querySelectorAll("[data-face]")) {
    const style = getComputedStyle(el);
    measure.font = style.fontWeight + " 100px " + style.fontFamily;
    const width = measure.measureText(el.dataset.face).width;
    el.style.setProperty("--fit", Math.min(18, 7500 / width) + "cqw");
  }
});
const form = root.querySelector("form");
if (form) {
  const [text, size] = form.querySelectorAll("input");
  const check = form.querySelector("[type=checkbox]");
  const output = form.querySelector("output");
  form.onsubmit = (event) => event.preventDefault();
  text.oninput = () => {
    root.classList.toggle("gd-editing", !!text.value);
    root
      .querySelectorAll(".gd-sample")
      .forEach((el) => (el.textContent = text.value || el.dataset.face));
  };
  size.oninput = () => {
    output.value = size.value + "px";
    root.style.setProperty("--sample", output.value);
  };
  if (check)
    check.onchange = () =>
      root.style.setProperty("--liga", check.checked ? "normal" : "none");
  form.onreset = () => {
    root.removeAttribute("style");
    root.classList.remove("gd-editing");
    root
      .querySelectorAll(".gd-sample")
      .forEach((el) => (el.textContent = el.dataset.face));
    output.value = "Auto";
  };
}
let timer;
root.addEventListener("click", async (event) => {
  const button = event.target.closest("[data-clip]");
  if (!button) return;
  const status = root.querySelector(".gd-status");
  clearTimeout(timer);
  try {
    await navigator.clipboard.writeText(button.dataset.clip);
    status.textContent = button.dataset.clip.startsWith("#")
      ? button.dataset.clip + " copied"
      : "CSS copied";
    timer = setTimeout(() => (status.textContent = ""), 1800);
  } catch {
    window.prompt("Copy this value", button.dataset.clip);
  }
});
const patterns = root.querySelectorAll("[data-pattern]");
for (const button of patterns)
  button.onclick = () => {
    for (const choice of patterns)
      choice.setAttribute("aria-pressed", String(choice === button));
    root.querySelector(".study-stage .study-art").style.background =
      button.dataset.pattern;
    root.querySelector("[data-gradient]").dataset.clip =
      "background: " + button.dataset.pattern + ";";
  };
const hearts = [...root.querySelectorAll("[data-palette-like]")];
if (hearts.length) {
  const fonts = !!root.querySelector("[data-type-library]");
  const kind = fonts ? "font" : "palette";
  const key = fonts ? "dt.liked-fonts.v1" : "dt.liked-palettes.v1";
  const grid = root.querySelector("[data-palette-grid]");
  const cards = grid ? [...grid.children] : [];
  const filters = root.querySelectorAll("[data-view]");
  // The write response is fresher than a cached GET for up to 15 + 60 seconds.
  let liked = new Set(),
    ranking = [],
    counts = null,
    revision = 0;
  function restore() {
    try {
      const snapshot = JSON.parse(localStorage.getItem(key));
      if (Array.isArray(snapshot?.liked)) liked = new Set(snapshot.liked);
      if (
        snapshot?.until > Date.now() &&
        snapshot.counts &&
        Array.isArray(snapshot.ranking)
      ) {
        counts = snapshot.counts;
        ranking = snapshot.ranking;
        return true;
      }
    } catch {}
    return false;
  }
  const search = root.querySelector(".palette-find input");
  const family = root.querySelector(".palette-find select");
  const access = root.querySelector("[data-access-filter]");
  function filterCards(onlyLiked) {
    const query = search.value.trim().toLowerCase();
    let total = 0;
    for (const card of cards) {
      card.hidden =
        (onlyLiked && !liked.has(card.dataset.palette)) ||
        !card.dataset.search.includes(query) ||
        (access?.value && card.dataset.access !== access.value) ||
        (family &&
          family.value !== "" &&
          !card.dataset.colors.split(" ").includes(family.value));
      if (!card.hidden) total++;
    }
    root.querySelector(".palette-find span").textContent =
      total + (fonts ? " font" : " palette") + (total === 1 ? "" : "s");
    const empty = root.querySelector("[data-no-likes]");
    empty.hidden = total > 0;
    empty.textContent = fonts
      ? onlyLiked && !liked.size
        ? "Tap a heart to keep a font here."
        : "No matching fonts."
      : onlyLiked && !liked.size
        ? "Tap the heart on a palette to keep it here on this browser."
        : "No matching palettes. Try another name, hex or color.";
  }
  if (grid) {
    search.oninput = () =>
      filterCards(new URLSearchParams(location.search).get("liked") === "1");
    if (family) family.onchange = search.oninput;
    if (access) access.onchange = search.oninput;
  }
  function render() {
    const onlyLiked = new URLSearchParams(location.search).get("liked") === "1";
    for (const btn of hearts) {
      const active = liked.has(btn.dataset.paletteLike);
      btn.setAttribute("aria-pressed", String(active));
      const count = counts ? (counts[btn.dataset.paletteLike] ?? 0) : null;
      const formatted = count === null ? "–" : count.toLocaleString("en-US");
      btn.querySelector("[data-like-count]").textContent = formatted;
      const label = btn.querySelector("[data-like-label]");
      if (label) label.textContent = active ? "Liked" : "Like";
      const description =
        count === null
          ? ""
          : ", " + formatted + (count === 1 ? " like" : " likes");
      btn.setAttribute(
        "aria-label",
        (active ? "Unlike " : "Like ") + btn.dataset.name + description,
      );
    }
    if (!grid) return;
    for (const btn of filters)
      btn.setAttribute(
        "aria-pressed",
        String((btn.dataset.view === "liked") === onlyLiked),
      );
    const order = new Map(ranking.map((id, i) => [id, i]));
    const score = (el) =>
      order.get(el.dataset.palette) ??
      (liked.has(el.dataset.palette) ? ranking.length : ranking.length + 1);
    const focus = document.activeElement;
    const sorted = [...cards].sort((a, b) => score(a) - score(b));
    for (const [i, card] of sorted.entries()) {
      if (grid.children[i] !== card) grid.insertBefore(card, grid.children[i]);
    }
    filterCards(onlyLiked);
    if (grid.contains(focus))
      (focus.closest("[hidden]")
        ? root.querySelector('[data-view="liked"]')
        : focus
      ).focus({ preventScroll: true });
  }
  for (const btn of filters)
    btn.onclick = () => {
      const url = new URL(location.href);
      if (btn.dataset.view === "liked") url.searchParams.set("liked", "1");
      else url.searchParams.delete("liked");
      history.replaceState(null, "", url);
      render();
    };
  function refresh() {
    const fresh = restore();
    render();
    const started = revision;
    if (!fresh)
      fetch("/api/favorites/?kind=" + kind)
        .then((res) => res.json())
        .then((data) => {
          if (started === revision && Array.isArray(data.ranking)) {
            ranking = data.ranking;
            counts = data.counts ?? null;
            render();
          }
        })
        .catch(() => {});
  }
  refresh();
  let queue = Promise.resolve();
  for (const btn of hearts)
    btn.onclick = () => {
      if (btn.getAttribute("aria-busy") === "true") return;
      const id = btn.dataset.paletteLike,
        add = !liked.has(id);
      btn.setAttribute("aria-busy", "true");
      revision++;
      queue = queue.then(async () => {
        try {
          const res = await fetch("/api/favorites/", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              kind,
              id,
              action: add ? "add" : "remove",
            }),
          });
          const data = await res.json();
          if (!res.ok || !data.ok || !Array.isArray(data.ranking))
            throw Error();
          ranking = data.ranking;
          counts = data.counts ?? null;
          if (add) liked.add(id);
          else liked.delete(id);
          try {
            localStorage.setItem(
              key,
              JSON.stringify({
                liked: [...liked],
                ranking,
                counts,
                until: Date.now() + 75000,
              }),
            );
          } catch {}
          render();
        } catch {
          const status = root.querySelector(".gd-status");
          clearTimeout(timer);
          status.textContent = "Couldn’t update like. Try again.";
          timer = setTimeout(() => (status.textContent = ""), 3200);
        } finally {
          btn.removeAttribute("aria-busy");
        }
      });
    };
  addEventListener("storage", (event) => {
    if (event.key === key) {
      refresh();
    }
  });
  addEventListener("pageshow", (event) => {
    if (event.persisted) {
      refresh();
    }
  });
}

const sample = root.querySelector("[data-sample]");
if (sample) {
  const active = new Set();
  function fit(el) {
    el.textContent = sample.value.trim() || el.dataset.original;
    measure.font = "100px " + el.style.fontFamily;
    el.style.setProperty(
      "--fit",
      Math.min(24, 8000 / measure.measureText(el.textContent).width) + "cqw",
    );
  }
  const observer = new IntersectionObserver(
    (entries) => {
      for (const { target: el, isIntersecting } of entries) {
        if (!isIntersecting) {
          active.delete(el);
          continue;
        }
        active.add(el);
        if (el.dataset.ready === "loaded") fit(el);
        if (el.dataset.started) continue;
        el.dataset.started = "true";
        const id = el.dataset.preview;
        new FontFace("dt-" + id, 'url("/specimens/' + id + '.woff2")')
          .load()
          .then((font) => {
            document.fonts.add(font);
            el.style.fontFamily = font.family;
            fit(el);
            el.dataset.ready = "loaded";
          })
          .catch(() => {
            el.textContent = "Preview unavailable";
            el.style.fontSize = "14px";
            el.dataset.ready = "failed";
          });
      }
    },
    { rootMargin: "320px" },
  );
  for (const el of root.querySelectorAll("[data-preview]"))
    observer.observe(el);
  sample.oninput = () => {
    for (const el of active) if (el.dataset.ready === "loaded") fit(el);
  };
}
// Load the large image only when a visitor opens its interactive map.
const scenePanel = root.querySelector(".nature-panel");
if (scenePanel) {
  const image = scenePanel.querySelector("img");
  const back = root.querySelector("[data-color-back]");
  const modes = root.querySelectorAll("[data-mode]");
  const pins = scenePanel.querySelectorAll("[data-pin]");
  const tones = scenePanel.querySelectorAll("[data-tone]");
  const copy = scenePanel.querySelector("[data-nature-copy]");
  const readout = scenePanel.querySelector(".nature-readout");
  function select(index) {
    const tone = tones[index],
      hex = tone.querySelector("code").textContent;
    for (const group of [pins, tones])
      group.forEach((el, i) =>
        el.setAttribute("aria-pressed", String(i === index)),
      );
    readout.textContent =
      tone.querySelector("span").textContent +
      " · Image pixel " +
      tone.dataset.pixel;
    copy.dataset.clip = hex;
    copy.textContent = "Copy " + hex;
  }
  for (const group of [pins, tones])
    group.forEach((el, i) => {
      el.onclick = () => select(i);
      el.onfocus = () => select(i);
      el.onpointerenter = (event) => {
        if (event.pointerType === "mouse") select(i);
      };
    });
  function display() {
    const nature = location.hash === "#nature";
    if (nature && !image.hasAttribute("src")) image.src = image.dataset.src;
    scenePanel.hidden = !nature;
    root.querySelector("[data-gradient-panel]").hidden = nature;
    back.href = nature ? "/colors/nature/" : "/colors/";
    back.textContent = nature ? "← Nature" : "← Color palettes";
    for (const mode of modes) {
      if ((mode.dataset.mode === "nature") === nature)
        mode.setAttribute("aria-current", "page");
      else mode.removeAttribute("aria-current");
    }
  }
  select(1);
  display();
  window.addEventListener("hashchange", display);
}
