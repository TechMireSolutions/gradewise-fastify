import { FiAlertTriangle } from "react-icons/fi";
import { cn } from "@/lib/cn.js";
import { statusTone } from "@/lib/ui.js";

/** What is allowed but probably not meant. It never stops the form from being saved. */
export default function FormWarning({ children, ...props }) {
  return (
    <p className={cn("flex items-start gap-2.5 rounded-lg border px-3.5 py-2.5 text-sm text-pretty", statusTone.warning)} {...props}>
      <FiAlertTriangle className="mt-0.5 shrink-0" aria-hidden="true" />
      <span>{children}</span>
    </p>
  );
}
