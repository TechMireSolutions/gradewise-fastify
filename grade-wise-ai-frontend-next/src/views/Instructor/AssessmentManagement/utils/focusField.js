/** Scrolls to a form field and focuses it, once a collapsed block holding it has opened. */
export function focusField(fieldId) {
  requestAnimationFrame(() => {
    const field = document.getElementById(fieldId);
    if (!field) return;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    field.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "center" });
    field.focus({ preventScroll: true });
  });
}
