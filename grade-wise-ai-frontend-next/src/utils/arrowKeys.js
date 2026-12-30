/** Index the key moves to in a list of `count` items, or null when it is not a movement key. */
export function nextIndex(key, index, count, rtl = false) {
  if (count === 0) return null;
  const forward = rtl ? "ArrowLeft" : "ArrowRight";
  const back = rtl ? "ArrowRight" : "ArrowLeft";
  if (key === "ArrowDown" || key === forward) return (index + 1) % count;
  if (key === "ArrowUp" || key === back) return index <= 0 ? count - 1 : index - 1;
  if (key === "Home") return 0;
  if (key === "End") return count - 1;
  return null;
}

/**
 * Key handler for a container of tabs, radios or menu items: arrows, Home and End
 * move focus between its `[role]` children. With `activate`, the new item is chosen too.
 */
export function moveFocusWithArrows(event, role, { activate = false } = {}) {
  const container = event.currentTarget;
  const items = [...container.querySelectorAll(`[role="${role}"]:not(:disabled)`)];
  const rtl = getComputedStyle(container).direction === "rtl";
  const next = nextIndex(event.key, items.indexOf(document.activeElement), items.length, rtl);
  if (next === null) return;
  event.preventDefault();
  items[next].focus();
  if (activate) items[next].click();
}
