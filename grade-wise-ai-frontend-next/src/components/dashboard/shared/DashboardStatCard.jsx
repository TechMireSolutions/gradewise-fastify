import { cn } from "@/lib/cn.js";

/** A figure and what it counts, for `DashboardStatGrid`. A null value shows as a dash: the figure is unknown, not zero. */
export default function DashboardStatCard({ label, value, loading = false, className }) {
  if (loading) {
    return (
      <div className={cn("animate-pulse p-3 sm:px-5 sm:py-4", className)}>
        <div className="mb-3 h-4 w-24 rounded bg-muted-foreground/15" />
        <div className="h-7 w-14 rounded bg-muted-foreground/20" />
      </div>
    );
  }

  return (
    <div className={cn("h-full p-3 transition-colors duration-150 sm:px-5 sm:py-4", className)}>
      <div className="text-xs text-muted-foreground text-pretty break-words sm:text-sm">{label}</div>
      <div className="mt-1 truncate text-xl font-medium text-foreground tabular-nums sm:text-2xl">
        {value ?? "—"}
      </div>
    </div>
  );
}
