import { cn } from "@/lib/cn.js";
import { focusRing, inputError, select as selectClass } from "@/lib/ui.js";
import { getErrorProps } from "./fieldProps.js";
import { FiChevronDown } from "react-icons/fi";

export default function Select({ className = "", error = false, containerClassName = "", ...props }) {
  return (
    <div className={cn("relative w-full", containerClassName)}>
      <select
        className={cn(
          selectClass,
          "pe-10",
          error && inputError,
          focusRing,
          className
        )}
        {...props}
        {...getErrorProps({ ...props, error })}
      />
      <FiChevronDown className="pointer-events-none absolute end-3.5 top-1/2 -translate-y-1/2 text-subtle-foreground text-sm" aria-hidden="true" />
    </div>
  );
}
