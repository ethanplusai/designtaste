const root = document.querySelector(".gd");
// A cyclic offset keeps every slot unique, even when the grid reflows.
const offset = Math.floor(Math.random() * 24);
for (const el of root.querySelectorAll("[data-art]")) {
  const slot = (Number(el.dataset.art) + offset) % 24;
  el.style.setProperty("--x", (slot % 6) * 20 + "%");
  el.style.setProperty("--y", (Math.floor(slot / 6) * 100) / 3 + "%");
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
  const status = root.querySelector("[role=status]");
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
const pin = root.querySelector(".study-image i");
for (const button of root.querySelectorAll("[data-x]")) {
  const locate = () => {
    pin.hidden = false;
    pin.style.left = button.dataset.x;
    pin.style.top = button.dataset.y;
  };
  button.onpointerenter = button.onfocus = button.onclick = locate;
  button.onpointerleave = button.onblur = () => {
    pin.hidden = true;
  };
}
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
