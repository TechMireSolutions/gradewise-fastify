import { cn } from "@/lib/cn.js";
import { focusRing, input, inputError, inputPlain } from "@/lib/ui.js";
import { getErrorProps, ignoreWhileComposing } from "./fieldProps.js";

export default function Input({ className = "", error = false, hasIcon = true, onKeyDown, ...props }) {
  return (
    <input
      className={cn(hasIcon ? input : inputPlain, error && inputError, focusRing, className)}
      onKeyDown={ignoreWhileComposing(onKeyDown)}
      {...props}
      {...getErrorProps({ ...props, error })}
    />
  );
}
