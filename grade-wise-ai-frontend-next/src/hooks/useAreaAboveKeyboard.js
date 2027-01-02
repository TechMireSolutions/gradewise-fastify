import { useEffect, useSyncExternalStore } from "react";

// Browser bars also change the height a little. A keyboard takes more than this.
const MIN_KEYBOARD_HEIGHT = 120;

function subscribe(onChange) {
  const viewport = window.visualViewport;
  viewport?.addEventListener("resize", onChange);
  viewport?.addEventListener("scroll", onChange);
  return () => {
    viewport?.removeEventListener("resize", onChange);
    viewport?.removeEventListener("scroll", onChange);
  };
}

/** "top height" of the part of the screen above the keyboard, or "" without one. Zooming in is not a keyboard. */
function getArea() {
  const viewport = window.visualViewport;
  if (!viewport || viewport.scale > 1.05) return "";
  if (document.documentElement.clientHeight - viewport.height < MIN_KEYBOARD_HEIGHT) return "";
  return `${Math.round(viewport.offsetTop)} ${Math.round(viewport.height)}`;
}

/**
 * The style that keeps a centered dialog above the on-screen keyboard, or undefined without a keyboard. Phones lay the
 * keyboard over the page, so the middle of the screen, and the buttons of a dialog there, can be behind it.
 */
export default function useAreaAboveKeyboard() {
  const area = useSyncExternalStore(subscribe, getArea, () => "");
  const hasKeyboard = area !== "";

  useEffect(() => {
    // The dialog has become shorter, which can hide the field that is being filled in.
    if (hasKeyboard) document.querySelector('[role="dialog"] :focus')?.scrollIntoView({ block: "nearest" });
  }, [hasKeyboard]);

  if (!hasKeyboard) return undefined;
  const [top, height] = area.split(" ").map(Number);
  return { top: top + height / 2, maxHeight: height - 16 };
}
