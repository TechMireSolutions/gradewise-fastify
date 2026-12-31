/** Scrolls to an element once it is drawn, without animation for users who prefer less motion. */
export function scrollToElement(ref, block = "start") {
  requestAnimationFrame(() => {
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    ref.current?.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block });
  });
}
