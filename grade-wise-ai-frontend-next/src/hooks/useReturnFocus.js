import { useState } from "react";

const getFocused = () => (typeof document === "undefined" ? null : document.activeElement);

/**
 * Gives the focus back to what had it before a dialog opened. Radix does this only for its own `Dialog.Trigger`, and
 * our dialogs are opened from code. Pass the result to `Dialog.Content` as `onCloseAutoFocus`.
 */
export default function useReturnFocus(isOpen) {
  const [wasOpen, setWasOpen] = useState(isOpen);
  // Noted while rendering: a field with `autoFocus` has taken the focus before any effect runs.
  const [opener, setOpener] = useState(() => (isOpen ? getFocused() : null));
  if (isOpen !== wasOpen) {
    setWasOpen(isOpen);
    if (isOpen) setOpener(getFocused());
  }

  return (event) => {
    event.preventDefault();
    // What the dialog did may have moved the focus already, such as to a new question block.
    // A dialog around this one catches the focus too, but only as a whole.
    const now = getFocused();
    const isLost = !now || now === document.body || now.matches('[role="dialog"]');
    if (isLost && opener?.isConnected) opener.focus({ preventScroll: true });
  };
}
