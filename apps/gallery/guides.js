const root = document.querySelector(".gd");
const form = root.querySelector("form");
if (form) {
  const [text, size] = form.querySelectorAll("input");
  const check = form.querySelector("[type=checkbox]");
  const output = form.querySelector("output");
  form.onsubmit = (event) => event.preventDefault();
  text.oninput = () =>
    root
      .querySelectorAll(".gd-sample")
      .forEach((el) => (el.textContent = text.value || text.defaultValue));
  size.oninput = () => {
    output.value = size.value + "px";
    root.style.setProperty("--sample", output.value);
  };
  if (check)
    check.onchange = () =>
      root.style.setProperty("--liga", check.checked ? "normal" : "none");
  form.onreset = () => {
    root.removeAttribute("style");
    root
      .querySelectorAll(".gd-sample")
      .forEach((el) => (el.textContent = text.defaultValue));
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
