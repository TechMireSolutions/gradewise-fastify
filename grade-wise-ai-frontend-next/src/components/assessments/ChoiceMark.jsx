import { FaCheck } from "react-icons/fa";
import { cn } from "@/lib/cn.js";

/** The circle before a choice, ticked when it is the answer. Its button tells screen readers with `aria-pressed`. */
export default function ChoiceMark({ isOn }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "flex size-5 shrink-0 items-center justify-center rounded-full border-2 transition-colors duration-150",
        isOn ? "border-primary bg-primary text-primary-foreground" : "border-muted-foreground"
      )}
    >
      {isOn && <FaCheck className="size-2.5" />}
    </span>
  );
}
