import { cn } from "@/lib/cn.js";
import { dividerLabel, dividerLine } from "@/lib/ui.js";

export default function AuthDivider({ label = "Or continue with email", className = "mb-6" }) {
  return (
    <div className={cn("relative", className)}>
      <div className="absolute inset-0 flex items-center" aria-hidden="true">
        <div className={cn("w-full", dividerLine)} />
      </div>
      <div className={dividerLabel}>
        <span className="px-4 bg-card">{label}</span>
      </div>
    </div>
  );
}
