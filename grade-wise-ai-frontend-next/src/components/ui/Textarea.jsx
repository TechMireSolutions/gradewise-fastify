import { cn } from "@/lib/cn.js";
import { focusRing, inputError, textarea as textareaClass } from "@/lib/ui.js";

export default function Textarea({
  className = "",
  error = false,
  onKeyDown,
  ...props
}) {
  const hasError = Boolean(error);
  const errorMessageId =
    props.id && hasError ? props["aria-errormessage"] || `${props.id}-error` : undefined;

  const handleKeyDown = (event) => {
    // Guard against IME composition session (Urdu, Arabic, Persian, CJK keyboards)
    if (event.nativeEvent?.isComposing) {
      return;
    }
    onKeyDown?.(event);
  };

  return (
    <textarea
      aria-invalid={hasError ? "true" : undefined}
      aria-errormessage={errorMessageId}
      className={cn(textareaClass, hasError && inputError, focusRing, className)}
      onKeyDown={handleKeyDown}
      {...props}
    />
  );
}
