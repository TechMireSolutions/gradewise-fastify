import { useCallback, useEffect, useState } from "react";

const UNDO_MS = 10_000;
const isTyping = (element) => element?.matches?.("input, textarea, select, [contenteditable]");

/**
 * Offers to take back the last action for ten seconds. `offer(message, restore)`
 * starts it. Ctrl+Z or Cmd+Z works too, except inside a text field, which has its own.
 */
export default function useUndo() {
  const [action, setAction] = useState(null);
  const [isPaused, setIsPaused] = useState(false);

  const dismiss = useCallback(() => {
    setAction(null);
    setIsPaused(false);
  }, []);
  const offer = useCallback((message, restore) => {
    setIsPaused(false);
    setAction({ message, restore });
  }, []);
  const undo = useCallback(() => {
    action?.restore();
    dismiss();
  }, [action, dismiss]);

  // Nobody has to hurry while pointing at the button.
  useEffect(() => {
    if (!action || isPaused) return;
    const timer = setTimeout(dismiss, UNDO_MS);
    return () => clearTimeout(timer);
  }, [action, isPaused, dismiss]);

  useEffect(() => {
    if (!action) return;
    const handleKey = (event) => {
      if (event.key?.toLowerCase() !== "z" || !(event.ctrlKey || event.metaKey) || event.shiftKey) return;
      if (isTyping(document.activeElement)) return;
      event.preventDefault();
      undo();
    };
    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, [action, undo]);

  return { message: action?.message ?? null, offer, undo, dismiss, setIsPaused };
}
