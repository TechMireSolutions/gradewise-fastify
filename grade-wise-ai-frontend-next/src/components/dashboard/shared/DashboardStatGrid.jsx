import { cn } from "@/lib/cn.js";
import { card } from "@/lib/ui.js";

const columnMap = {
  1: "grid-cols-1",
  2: "grid-cols-1 sm:grid-cols-2",
  3: "grid-cols-3",
  4: "grid-cols-2 lg:grid-cols-4",
  5: "grid-cols-2 sm:grid-cols-3 lg:grid-cols-5",
  6: "grid-cols-2 sm:grid-cols-3 lg:grid-cols-6",
};

/** Figures side by side in one card, with a line between them. */
export default function DashboardStatGrid({ children, columns = 4, className }) {
  const colClass = columnMap[columns] || columnMap[4];
  return (
    <div
      className={cn(
        card,
        // Every figure draws its own start and top line. The outer ones fall outside the card and are cut off.
        "mb-8 grid overflow-hidden *:-ms-px *:-mt-px *:border-s *:border-t *:border-border",
        colClass,
        className
      )}
    >
      {children}
    </div>
  );
}
