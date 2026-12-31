import { cn } from "@/lib/cn.js";
import LoadingSpinner from "./LoadingSpinner.jsx";

/** Centered loader with a message, for a panel whose content is being prepared. */
export default function BusyNotice({ className = "py-28", children }) {
  return (
    <div className={cn("flex flex-col items-center justify-center gap-4 text-sm text-muted-foreground", className)}>
      <div className="p-4 rounded-full bg-primary/10 border border-primary/25">
        <LoadingSpinner size="lg" type="dots" color="blue" />
      </div>
      {children}
    </div>
  );
}
