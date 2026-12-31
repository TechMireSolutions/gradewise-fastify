"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { FaCheck, FaChevronDown } from "react-icons/fa";
import { ROLE_ICON_MAP } from "@/components/ui/roleIcons.js";
import { getDashboardRoles } from "@/config/roles.js";
import { cn } from "@/lib/cn.js";
import { focusRing } from "@/lib/ui.js";
import { moveFocusWithArrows } from "@/utils/arrowKeys.js";
import { getDestinationRoute } from "@/utils/redirectByRole.js";
import { ROLE_LABELS } from "@/utils/roleDisplay.js";

/** Links to every dashboard `role` may use. `activeRole` is the one that is open. */
export function DashboardLinks({ role, activeRole, onNavigate, itemRole }) {
  return getDashboardRoles(role).map((dashboard) => {
    const Icon = ROLE_ICON_MAP[dashboard];
    const isActive = dashboard === activeRole;
    return (
      <Link
        key={dashboard}
        href={getDestinationRoute(dashboard)}
        role={itemRole}
        tabIndex={itemRole ? -1 : undefined}
        aria-current={isActive ? "true" : undefined}
        onClick={onNavigate}
        className={cn(
          "flex min-h-11 items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
          focusRing,
          isActive
            ? "bg-surface-elevated text-foreground"
            : "text-secondary-foreground hover:bg-surface-elevated hover:text-foreground"
        )}
      >
        <Icon className="h-4 w-4 shrink-0 text-indigo-700 dark:text-indigo-400" aria-hidden="true" />
        <span className="flex-1">{ROLE_LABELS[dashboard]}</span>
        {isActive && <FaCheck className="h-3 w-3 shrink-0" aria-hidden="true" />}
      </Link>
    );
  });
}

/** The button around `children` that opens the list of dashboards. */
export default function DashboardSwitcher({ role, activeRole, className, children }) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef(null);
  const buttonRef = useRef(null);
  const menuRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return;
    menuRef.current?.querySelector('[role="menuitem"]')?.focus();
    const closeOutside = (event) => {
      if (!containerRef.current?.contains(event.target)) setIsOpen(false);
    };
    document.addEventListener("pointerdown", closeOutside);
    return () => document.removeEventListener("pointerdown", closeOutside);
  }, [isOpen]);

  const handleKeyDown = (event) => {
    if (event.key === "Escape") {
      setIsOpen(false);
      buttonRef.current?.focus();
    } else if (event.key === "Tab") setIsOpen(false);
    else moveFocusWithArrows(event, "menuitem");
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setIsOpen((open) => !open)}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        aria-label={`Switch dashboard. Now: ${ROLE_LABELS[activeRole]}`}
        title="Switch dashboard"
        className={cn(className, "min-h-11 cursor-pointer text-start hover:bg-surface-elevated", focusRing)}
      >
        {children}
        <FaChevronDown className="h-3 w-3 shrink-0 text-muted-foreground" aria-hidden="true" />
      </button>
      {isOpen && (
        <div
          ref={menuRef}
          role="menu"
          aria-label="Dashboards"
          onKeyDown={handleKeyDown}
          className="absolute end-0 top-full z-50 mt-2 w-52 rounded-xl border border-border bg-background p-1.5 shadow-2xl"
        >
          <DashboardLinks role={role} activeRole={activeRole} itemRole="menuitem" onNavigate={() => setIsOpen(false)} />
        </div>
      )}
    </div>
  );
}
