"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { FaCheck, FaChevronDown, FaSignOutAlt, FaUser } from "react-icons/fa";
import { ROLE_ICON_MAP } from "@/components/ui/roleIcons.js";
import { getDashboardRoles } from "@/config/roles.js";
import { cn } from "@/lib/cn.js";
import { focusRing } from "@/lib/ui.js";
import { moveFocusWithArrows } from "@/utils/arrowKeys.js";
import { getDestinationRoute } from "@/utils/redirectByRole.js";
import { ROLE_LABELS } from "@/utils/roleDisplay.js";
import { PROFILE_LINK, isActiveNavPath } from "./navLinks.js";

/** One row: a link when `href` is given, otherwise a button. */
function MenuLink({ href, icon: Icon, current, itemRole, onNavigate, children }) {
  const Component = href ? Link : "button";
  return (
    <Component
      {...(href ? { href } : { type: "button" })}
      role={itemRole}
      tabIndex={itemRole ? -1 : undefined}
      aria-current={current || undefined}
      onClick={onNavigate}
      className={cn(
        "flex min-h-11 w-full cursor-pointer items-center gap-2.5 rounded-lg px-3 py-2.5 text-start text-sm font-medium transition-colors",
        focusRing,
        current
          ? "bg-surface-elevated text-foreground"
          : "text-secondary-foreground hover:bg-surface-elevated hover:text-foreground"
      )}
    >
      <Icon className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
      {children}
    </Component>
  );
}

/** Links to every dashboard `role` may use. `activeRole` is the one that is open. */
export function DashboardLinks({ role, activeRole, onNavigate, itemRole }) {
  return getDashboardRoles(role).map((dashboard) => {
    const isActive = dashboard === activeRole;
    return (
      <MenuLink
        key={dashboard}
        href={getDestinationRoute(dashboard)}
        icon={ROLE_ICON_MAP[dashboard]}
        current={isActive && "true"}
        itemRole={itemRole}
        onNavigate={onNavigate}
      >
        <span className="flex-1">{ROLE_LABELS[dashboard]}</span>
        {isActive && <FaCheck className="h-3 w-3 shrink-0" aria-hidden="true" />}
      </MenuLink>
    );
  });
}

/** The button around `children` that opens the list of dashboards, if there are several, the profile and the logout. */
export default function AccountMenu({ role, activeRole, onLogout, className, children }) {
  const pathname = usePathname();
  const canSwitch = getDashboardRoles(role).length > 1;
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
        aria-label={canSwitch ? `Account menu. Dashboard: ${ROLE_LABELS[activeRole]}` : "Account menu"}
        title="Account menu"
        className={cn(className, "min-h-11 cursor-pointer text-start hover:bg-surface-elevated", focusRing)}
      >
        {children}
        <FaChevronDown className="h-3 w-3 shrink-0 text-muted-foreground" aria-hidden="true" />
      </button>
      {isOpen && (
        <div
          ref={menuRef}
          role="menu"
          aria-label="Account"
          onKeyDown={handleKeyDown}
          className="absolute end-0 top-full z-50 mt-2 w-52 rounded-lg border border-border bg-card p-1.5 shadow-lg"
        >
          {canSwitch && (
            <>
              <DashboardLinks role={role} activeRole={activeRole} itemRole="menuitem" onNavigate={() => setIsOpen(false)} />
              <div role="separator" className="my-1.5 border-t border-border" />
            </>
          )}
          <MenuLink
            href={PROFILE_LINK.href}
            icon={FaUser}
            current={isActiveNavPath(pathname, PROFILE_LINK.href) && "page"}
            itemRole="menuitem"
            onNavigate={() => setIsOpen(false)}
          >
            {PROFILE_LINK.name}
          </MenuLink>
          <div role="separator" className="my-1.5 border-t border-border" />
          <MenuLink
            icon={FaSignOutAlt}
            itemRole="menuitem"
            onNavigate={() => {
              setIsOpen(false);
              onLogout();
            }}
          >
            Logout
          </MenuLink>
        </div>
      )}
    </div>
  );
}
