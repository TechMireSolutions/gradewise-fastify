import { getMarkingChoice } from "./markingSets.js";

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

/** Goes to the first block that still needs one of the institute's marking sets. Returns whether there is one. */
export function focusBlockWithoutSet(blocks, choices) {
  const index = blocks.findIndex((block) => !getMarkingChoice(block, choices).isAllowed);
  if (index >= 0) focusField(`markingSet-${index}`);
  return index >= 0;
}
