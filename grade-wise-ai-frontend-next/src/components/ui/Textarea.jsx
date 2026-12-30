import { cn } from "@/lib/cn.js";
import { focusRing, inputError, textarea as textareaClass } from "@/lib/ui.js";
import { getErrorProps, ignoreWhileComposing } from "./fieldProps.js";

export default function Textarea({ className = "", error = false, onKeyDown, ...props }) {
  return (
    <textarea
      className={cn(textareaClass, error && inputError, focusRing, className)}
      onKeyDown={ignoreWhileComposing(onKeyDown)}
      {...props}
      {...getErrorProps({ ...props, error })}
    />
  );
}
