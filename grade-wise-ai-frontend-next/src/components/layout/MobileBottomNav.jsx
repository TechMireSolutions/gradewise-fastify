"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/cn.js";
import { focusRing } from "@/lib/ui.js";
import useAuthStore from "@/features/auth/store.js";
import { getBottomNavItems, isActiveNavPath } from "./navLinks.js";
import { NavIcon } from "./Navbar.jsx";

const GRID_COLS_MAP = {
  2: "grid-cols-2",
  3: "grid-cols-3",
  4: "grid-cols-4",
  5: "grid-cols-5",
};

export default function MobileBottomNav() {
  const user = useAuthStore((s) => s.user);
  const pathname = usePathname();

  if (!user) return null;

  const items = getBottomNavItems(user, pathname);
  if (items.length === 0) return null;

  const gridCols = GRID_COLS_MAP[items.length] ?? "grid-cols-4";

  return (
    <nav
      aria-label="Mobile quick navigation"
      className="lg:hidden fixed bottom-0 inset-x-0 z-40 border-t border-border bg-nav/95 backdrop-blur-xl pb-[env(safe-area-inset-bottom,0px)]"
    >
      <div className={cn("grid h-16 px-1", gridCols)}>
        {items.map((item) => {
          const isActive = isActiveNavPath(pathname, item.href);
          return (
            <Link
              key={item.id}
              href={item.href}
              aria-current={isActive ? "page" : undefined}
              className={cn(
                "relative flex flex-col items-center justify-center gap-1 rounded-xl min-h-14 px-1 text-[11px] font-medium transition-colors duration-150",
                focusRing,
                isActive
                  ? "text-indigo-700 dark:text-indigo-300 font-semibold"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              {isActive && (
                <span
                  aria-hidden="true"
                  className="absolute top-0 inset-x-3 h-0.5 rounded-full bg-gradient-to-r from-teal-600 to-indigo-600"
                />
              )}
              <NavIcon
                iconKey={item.iconKey}
                className={cn(
                  "w-4 h-4 shrink-0 transition-transform duration-150",
                  isActive && "scale-110"
                )}
              />
              <span className="max-w-full truncate leading-tight">
                {item.shortName || item.name}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
