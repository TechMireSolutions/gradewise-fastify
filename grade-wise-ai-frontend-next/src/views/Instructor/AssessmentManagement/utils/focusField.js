/** Scrolls to an element and focuses it, once the page shows the latest change. */
export function focusField(fieldId) {
  requestAnimationFrame(() => {
    const field = document.getElementById(fieldId);
    if (!field) return;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    field.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "center" });
    field.focus({ preventScroll: true });
  });
}

/** Focuses a whole question block, which works even when it is collapsed. */
export const focusBlock = (index) => focusField(`question-block-${index}`);
