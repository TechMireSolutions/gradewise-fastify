"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import * as Dialog from "@radix-ui/react-dialog";
import { cn } from "@/lib/cn.js";
import { card, headingGradient, nav, btn, shape, focusRing } from "@/lib/ui.js";
import { getRoleBadgeColor } from "@/utils/roleDisplay.js";
import { ROLE_ICON_MAP } from "@/components/ui/roleIcons.js";
import { getDashboardRoles } from "@/config/roles.js";
import { getActiveDashboardRole } from "@/utils/redirectByRole.js";
import DashboardSwitcher, { DashboardLinks } from "./DashboardSwitcher.jsx";
import useAuthStore from "@/features/auth/store.js";
import { ThemeToggle } from "@/components/theme";
import {
  ROLE_LABELS,
  getBrandHref,
  getNavItems,
  isActiveNavPath,
} from "./navLinks.js";
import {
  FaHome,
  FaUser,
  FaChartBar,
  FaClipboardList,
  FaPlus,
  FaUserGraduate,
  FaTachometerAlt,
  FaGraduationCap,
  FaSignOutAlt,
  FaUsers,
  FaKey,
  FaHeartbeat,
  FaBars,
  FaTimes,
} from "react-icons/fa";

const NAV_ICON_MAP = {
  home: FaHome,
  user: FaUser,
  signup: FaUserGraduate,
  dashboard: FaTachometerAlt,
  users: FaUsers,
  key: FaKey,
  chart: FaChartBar,
  health: FaHeartbeat,
  assessments: FaClipboardList,
  plus: FaPlus,
  students: FaUserGraduate,
};

export function NavIcon({ iconKey, className = "w-4 h-4 shrink-0" }) {
  const Icon = NAV_ICON_MAP[iconKey] ?? FaUser;
  return <Icon className={className} aria-hidden="true" />;
}

const userChip = "flex items-center gap-2 px-2.5 py-1.5 rounded-xl border border-border bg-card/70 shadow-none";

function UserSummary({ user, icon: Icon, detail }) {
  return (
    <>
      <span className="text-indigo-700 dark:text-indigo-400 text-sm shrink-0">
        <Icon aria-hidden="true" />
      </span>
      <span className="hidden xl:block max-w-[9rem]">
        <span className="block text-xs font-semibold text-foreground leading-tight truncate">{user.name}</span>
        <span className="block text-xs text-muted-foreground leading-tight truncate">{detail}</span>
      </span>
    </>
  );
}

function Navbar() {
  const { user, logout } = useAuthStore();
  const pathname = usePathname();
  const router = useRouter();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const UserRoleIcon = ROLE_ICON_MAP[user?.role] ?? FaUser;
  const brandHref = getBrandHref(user);
  const navLinks = getNavItems(user, pathname);
  const activeRole = user && getActiveDashboardRole(user.role, pathname);
  const canSwitch = getDashboardRoles(user?.role).length > 1;
  const roleLabel = user ? (ROLE_LABELS[user.role] ?? user.role) : "";

  const closeMobileMenu = () => setIsMobileMenuOpen(false);

  const handleLogout = async () => {
    await logout();
    closeMobileMenu();
    router.push("/");
  };

  return (
    <header className={cn(nav, "transition-colors duration-200")}>
      <div className="w-full max-w-7xl mx-auto px-3 sm:px-4 lg:px-6">
        <div className="flex justify-between items-center h-16 gap-2">
          {/* Logo */}
          <div className="flex items-center shrink-0">
            <Link
              href={brandHref}
              className={cn(
                "flex items-center gap-2.5 group rounded-xl min-h-11 px-1",
                focusRing
              )}
              onClick={closeMobileMenu}
            >
              <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-teal-600 to-indigo-600 flex items-center justify-center shrink-0 transform group-hover:scale-105 transition-transform duration-200 shadow-lg shadow-teal-500/25">
                <FaGraduationCap className="text-white text-sm" aria-hidden="true" />
              </div>
              <span
                className={cn(
                  "text-lg sm:text-xl font-bold whitespace-nowrap tracking-tight",
                  headingGradient
                )}
              >
                Gradewise AI
              </span>
            </Link>
          </div>

          {/* Desktop Navigation — labels stay visible from lg (1024px) upward */}
          <nav
            aria-label="Primary"
            className="hidden lg:flex items-center gap-1 flex-1 justify-end min-w-0"
          >
            <div className="flex items-center gap-0.5 xl:gap-1">
              {navLinks.map((link) => {
                const isActive = isActiveNavPath(pathname, link.href);
                return (
                  <Link
                    key={link.id}
                    href={link.href}
                    aria-current={isActive ? "page" : undefined}
                    className={cn(
                      "flex items-center gap-1.5 px-2.5 xl:px-3 py-2 rounded-xl text-[13px] xl:text-sm font-medium transition duration-200 whitespace-nowrap min-h-11",
                      focusRing,
                      isActive
                        ? "bg-gradient-to-r from-teal-600 to-indigo-600 text-white shadow-md shadow-teal-500/20"
                        : "text-muted-foreground hover:text-foreground hover:bg-surface-elevated"
                    )}
                  >
                    <NavIcon iconKey={link.iconKey} className="w-3.5 h-3.5 xl:w-4 xl:h-4 shrink-0" />
                    <span>{link.name}</span>
                  </Link>
                );
              })}
            </div>

            <ThemeToggle className="ms-1.5 shrink-0" />

            {user && (
              <div className="flex items-center gap-2 ps-2.5 ms-1 border-s border-border shrink-0">
                {canSwitch ? (
                  <DashboardSwitcher role={user.role} activeRole={activeRole} className={userChip}>
                    <UserSummary user={user} icon={ROLE_ICON_MAP[activeRole]} detail={`${ROLE_LABELS[activeRole]} dashboard`} />
                  </DashboardSwitcher>
                ) : (
                  <div title={`${user.name} (${roleLabel})`} className={userChip}>
                    <UserSummary
                      user={user}
                      icon={UserRoleIcon}
                      detail={user.name?.trim().toLowerCase() === roleLabel.toLowerCase() ? user.email || roleLabel : roleLabel}
                    />
                  </div>
                )}
                <button
                  type="button"
                  onClick={handleLogout}
                  aria-label="Logout"
                  title="Logout"
                  className={cn(
                    btn.danger,
                    "whitespace-nowrap min-w-11"
                  )}
                >
                  <FaSignOutAlt aria-hidden="true" />
                  <span className="hidden xl:inline">Logout</span>
                </button>
              </div>
            )}
          </nav>

          {/* Mobile Controls + Accessible Slide-Over Drawer */}
          <div className="lg:hidden flex items-center gap-1.5 shrink-0">
            <ThemeToggle />
            <Dialog.Root open={isMobileMenuOpen} onOpenChange={setIsMobileMenuOpen}>
              <Dialog.Trigger asChild>
                <button
                  type="button"
                  aria-label="Open navigation menu"
                  aria-expanded={isMobileMenuOpen}
                  className={cn(
                    "p-2 rounded-xl text-muted-foreground hover:text-foreground hover:bg-surface-elevated transition duration-150 cursor-pointer min-h-11 min-w-11 flex items-center justify-center",
                    focusRing
                  )}
                >
                  <FaBars className="h-5 w-5" aria-hidden="true" />
                </button>
              </Dialog.Trigger>

              <Dialog.Portal>
                <Dialog.Overlay className="lg:hidden fixed inset-0 z-50 bg-black/50 backdrop-blur-sm" />
                <Dialog.Content
                  aria-describedby={undefined}
                  className="lg:hidden fixed inset-y-0 end-0 z-50 w-[min(20rem,85dvw)] bg-card border-s border-border shadow-2xl flex flex-col overscroll-contain focus-visible:outline-none"
                >
                  <div className="flex items-center justify-between px-4 py-3 border-b border-border">
                    <Dialog.Title className="text-base font-bold text-foreground">
                      Menu
                    </Dialog.Title>
                    <Dialog.Close asChild>
                      <button
                        type="button"
                        aria-label="Close navigation menu"
                        className={cn(
                          "min-h-11 min-w-11 flex items-center justify-center rounded-xl text-muted-foreground hover:text-foreground hover:bg-surface-elevated transition cursor-pointer",
                          focusRing
                        )}
                      >
                        <FaTimes className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </Dialog.Close>
                  </div>

                  <nav
                    aria-label="Mobile navigation"
                    className="flex-1 overflow-y-auto px-3 py-4 space-y-1"
                  >
                    {navLinks.map((link) => {
                      const isActive = isActiveNavPath(pathname, link.href);
                      return (
                        <Link
                          key={link.id}
                          href={link.href}
                          onClick={closeMobileMenu}
                          aria-current={isActive ? "page" : undefined}
                          className={cn(
                            "flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition duration-200 min-h-11",
                            focusRing,
                            isActive
                              ? "bg-gradient-to-r from-teal-600 to-indigo-600 text-white shadow-md shadow-teal-500/20"
                              : "text-secondary-foreground hover:text-foreground hover:bg-surface-elevated"
                          )}
                        >
                          <NavIcon
                            iconKey={link.iconKey}
                            className={cn(
                              "w-4 h-4 shrink-0",
                              isActive
                                ? "text-white"
                                : "text-indigo-700 dark:text-indigo-400"
                            )}
                          />
                          <span>{link.name}</span>
                        </Link>
                      );
                    })}
                    {canSwitch && (
                      <div role="group" aria-labelledby="drawer-dashboards" className="mt-4 space-y-1 border-t border-border pt-4">
                        <p id="drawer-dashboards" className="px-3 pb-1 text-xs font-semibold text-muted-foreground">
                          Switch dashboard
                        </p>
                        <DashboardLinks role={user.role} activeRole={activeRole} onNavigate={closeMobileMenu} />
                      </div>
                    )}
                  </nav>

                  {user && (
                    <div className="border-t border-border p-4 space-y-3 safe-area-bottom">
                      <div className={cn(card, "p-3.5 shadow-none")}>
                        <div className="flex items-center gap-3">
                          <div className="p-2.5 rounded-xl bg-gradient-to-br from-teal-600 to-indigo-600 shadow-md shadow-teal-500/20 text-white text-base shrink-0">
                            <UserRoleIcon aria-hidden="true" />
                          </div>
                          <div className="min-w-0">
                            <div className="font-semibold text-foreground text-sm leading-tight truncate">
                              {user.name}
                            </div>
                            <div className="text-xs text-muted-foreground truncate mt-0.5">
                              {user.email}
                            </div>
                            <div
                              className={cn(
                                "inline-flex items-center gap-1 mt-1.5 px-2.5 py-0.5 text-xs font-semibold border",
                                shape.badge,
                                getRoleBadgeColor(user.role)
                              )}
                            >
                              {roleLabel}
                            </div>
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={handleLogout}
                        className={cn(btn.danger, "w-full")}
                      >
                        <FaSignOutAlt className="w-4 h-4" aria-hidden="true" />
                        <span>Logout</span>
                      </button>
                    </div>
                  )}
                </Dialog.Content>
              </Dialog.Portal>
            </Dialog.Root>
          </div>
        </div>
      </div>
    </header>
  );
}

export default Navbar;
