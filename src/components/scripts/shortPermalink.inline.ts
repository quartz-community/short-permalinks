const resetTimers = new WeakMap<HTMLElement, number>();

/** Copies the short link with the Clipboard API; asks the visitor to copy it where that fails. */
async function copyShortPermalink(this: HTMLButtonElement) {
  const url = this.dataset.url || new URL(this.dataset.href ?? "", window.location.href).href;
  try {
    await navigator.clipboard.writeText(url);
  } catch {
    // no clipboard access (a page served over plain http, or permission refused)
    window.prompt(this.getAttribute("aria-label") ?? "", url);
    return;
  }
  const label = this.querySelector<HTMLElement>(".short-permalink-label");
  if (!label) return;
  label.dataset.text ??= label.textContent ?? "";
  label.textContent = this.dataset.copied ?? label.dataset.text;
  this.classList.add("copied");
  window.clearTimeout(resetTimers.get(this));
  resetTimers.set(
    this,
    window.setTimeout(() => {
      label.textContent = label.dataset.text ?? "";
      this.classList.remove("copied");
    }, 2000),
  );
}

document.addEventListener("nav", () => {
  for (const button of document.querySelectorAll<HTMLButtonElement>(".short-permalink-copy")) {
    button.addEventListener("click", copyShortPermalink);
    window.addCleanup(() => button.removeEventListener("click", copyShortPermalink));
  }
});
