/** Accessibility attributes for a control in its error state. The message id defaults to `<id>-error`. */
export function getErrorProps({ id, error, "aria-errormessage": messageId }) {
  if (!error) return {};
  return {
    "aria-invalid": "true",
    "aria-errormessage": id ? messageId || `${id}-error` : undefined,
  };
}

/** Ignores key presses that belong to an input method (Urdu, Arabic, Persian, CJK keyboards). */
export function ignoreWhileComposing(onKeyDown) {
  return (event) => {
    if (!event.nativeEvent?.isComposing) onKeyDown?.(event);
  };
}
