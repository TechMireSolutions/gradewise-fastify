import { cn } from "@/lib/cn.js";
import { card } from "@/lib/ui.js";

/** A figure and what it counts. A null value shows as a dash: the figure is unknown, not zero. */
export default function DashboardStatCard({ label, value, loading = false, className }) {
  if (loading) {
    return (
      <div className={cn(card, "animate-pulse p-4 sm:p-5", className)}>
        <div className="mb-3 h-4 w-24 rounded bg-muted-foreground/15" />
        <div className="h-7 w-14 rounded bg-muted-foreground/20" />
      </div>
    );
  }

  return (
    <div className={cn(card, "h-full p-4 transition-colors duration-150 sm:p-5", className)}>
      <div className="text-sm text-muted-foreground text-pretty break-words">{label}</div>
      <div className="mt-2 truncate text-2xl font-medium leading-none text-foreground tabular-nums sm:text-3xl">
        {value ?? "—"}
      </div>
    </div>
  );
}
