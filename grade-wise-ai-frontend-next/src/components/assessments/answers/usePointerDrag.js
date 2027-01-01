import { useEffect, useRef, useState } from "react";

/** A press that moves less than this many pixels is a click. */
const MIN_MOVE = 5;

/**
 * Drags an item with a mouse, pen or finger. A finger drags only by a `data-grip`, so that it can still
 * scroll the page everywhere else. `findTarget(event, item)` says what is under the pointer, and
 * `onDrop(item, target)` runs when it is let go there.
 */
export default function usePointerDrag({ findTarget, onDrop }) {
  const [drag, setDrag] = useState(null);
  const [pressed, setPressed] = useState(null);
  const handlersRef = useRef();

  useEffect(() => {
    handlersRef.current = { findTarget, onDrop };
  });

  useEffect(() => {
    if (!pressed) return;
    const { item, pointerId, x, y } = pressed;
    let isDragging = false;
    const move = (event) => {
      if (event.pointerId !== pointerId) return;
      isDragging ||= Math.hypot(event.clientX - x, event.clientY - y) >= MIN_MOVE;
      if (isDragging) setDrag({ item, x: event.clientX, y: event.clientY, target: handlersRef.current.findTarget(event, item) });
    };
    const stop = () => {
      setDrag(null);
      setPressed(null);
    };
    const drop = (event) => {
      if (event.pointerId !== pointerId) return;
      const target = isDragging ? handlersRef.current.findTarget(event, item) : null;
      stop();
      if (target !== null) handlersRef.current.onDrop(item, target);
    };
    // Otherwise the mouse would select text on its way, and the browser would drag selected text instead of the item.
    const keepStill = (event) => event.preventDefault();
    window.addEventListener("selectstart", keepStill);
    window.addEventListener("dragstart", keepStill);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", drop);
    window.addEventListener("pointercancel", stop);
    return () => {
      window.removeEventListener("selectstart", keepStill);
      window.removeEventListener("dragstart", keepStill);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", drop);
      window.removeEventListener("pointercancel", stop);
    };
  }, [pressed]);

  const startDrag = (event, item) => {
    const isByGrip = event.pointerType !== "touch" || event.target.closest("[data-grip]");
    if (event.button === 0 && isByGrip) setPressed({ item, pointerId: event.pointerId, x: event.clientX, y: event.clientY });
  };

  return { drag, startDrag };
}
