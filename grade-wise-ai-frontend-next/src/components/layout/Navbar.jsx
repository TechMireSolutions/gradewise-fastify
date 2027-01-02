"use client";

import SiteName from "@/components/SiteName.jsx";
import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import * as Dialog from "@radix-ui/react-dialog";
import { cn } from "@/lib/cn.js";
import { nav, btn, shape, focusRing, focusRingInset } from "@/lib/ui.js";
import { getRoleBadgeColor } from "@/utils/roleDisplay.js";
import { ROLE_ICON_MAP } from "@/components/ui/roleIcons.js";
import { getDashboardRoles } from "@/config/roles.js";
import { getActiveDashboardRole } from "@/utils/redirectByRole.js";
import AccountMenu, { DashboardLinks } from "./AccountMenu.jsx";
import useAuthStore from "@/features/auth/store.js";
import { useMyInstitutes } from "@/hooks/useInstitutes.js";
import BrandMark from "./BrandMark.jsx";
import { ThemeToggle } from "@/components/theme";
import {
  PROFILE_LINK,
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
  FaSignOutAlt,
  FaUsers,
  FaUniversity,
  FaKey,
  FaHeartbeat,
  FaBars,
  FaTimes,
} from "react-icons/fa";
import { getSignInName } from "@/utils/signInName.js";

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
  institutes: FaUniversity,
};

export function NavIcon({ iconKey, className = "w-4 h-4 shrink-0" }) {
  const Icon = NAV_ICON_MAP[iconKey] ?? FaUser;
  return <Icon className={className} aria-hidden="true" />;
}

const userChip = "flex items-center gap-2 px-2.5 py-1.5 rounded-lg";

function UserSummary({ user, icon: Icon, detail }) {
  return (
    <>
      <span className="text-muted-foreground text-sm shrink-0">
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
  const { institutes } = useMyInstitutes();
  const navLinks = getNavItems(user, pathname, institutes);
  const headerLinks = navLinks.filter(({ id }) => id !== PROFILE_LINK.id);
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
                "flex items-center gap-2.5 group rounded-lg min-h-11 px-1",
                focusRing
              )}
              onClick={closeMobileMenu}
            >
              <BrandMark />
              <span
                className={cn(
                  "text-lg font-semibold whitespace-nowrap text-foreground"
                )}
              >
                <SiteName />
              </span>
            </Link>
          </div>

          {/* Desktop Navigation — labels stay visible from lg (1024px) upward */}
          <nav
            aria-label="Primary"
            className="hidden lg:flex items-center gap-1 flex-1 justify-end min-w-0"
          >
            <div className="flex items-center">
              {headerLinks.map((link) => {
                const isActive = isActiveNavPath(pathname, link.href);
                return (
                  <Link
                    key={link.id}
                    href={link.href}
                    aria-current={isActive ? "page" : undefined}
                    className={cn(
                      "relative flex h-16 items-center px-2.5 text-sm font-medium whitespace-nowrap transition-colors duration-150 xl:px-3.5",
                      focusRingInset,
                      isActive ? "text-foreground" : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {link.name}
                    {isActive && <span aria-hidden="true" className="absolute inset-x-2.5 bottom-0 border-b-2 border-primary xl:inset-x-3.5" />}
                  </Link>
                );
              })}
            </div>

            <ThemeToggle className="ms-1 shrink-0" />

            {user && (
              <div className="shrink-0">
                <AccountMenu role={user.role} activeRole={activeRole} onLogout={handleLogout} className={userChip}>
                  {canSwitch ? (
                    <UserSummary user={user} icon={ROLE_ICON_MAP[activeRole]} detail={`${ROLE_LABELS[activeRole]} dashboard`} />
                  ) : (
                    <UserSummary
                      user={user}
                      icon={UserRoleIcon}
                      detail={user.name?.trim().toLowerCase() === roleLabel.toLowerCase() ? getSignInName(user) || roleLabel : roleLabel}
                    />
                  )}
                </AccountMenu>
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
                    "p-2 rounded-lg text-muted-foreground hover:text-foreground hover:bg-surface-elevated transition duration-150 cursor-pointer min-h-11 min-w-11 flex items-center justify-center",
                    focusRing
                  )}
                >
                  <FaBars className="h-5 w-5" aria-hidden="true" />
                </button>
              </Dialog.Trigger>

              <Dialog.Portal>
                <Dialog.Overlay className="lg:hidden fixed inset-0 z-50 bg-black/40" />
                <Dialog.Content
                  aria-describedby={undefined}
                  className="lg:hidden fixed inset-y-0 end-0 z-50 w-[min(20rem,85dvw)] bg-card border-s border-border shadow-2xl flex flex-col overscroll-contain focus-visible:outline-hidden"
                >
                  <div className="flex items-center justify-between px-4 py-3 border-b border-border">
                    <Dialog.Title className="text-base font-semibold text-foreground">
                      Menu
                    </Dialog.Title>
                    <Dialog.Close asChild>
                      <button
                        type="button"
                        aria-label="Close navigation menu"
                        className={cn(
                          "min-h-11 min-w-11 flex items-center justify-center rounded-lg text-muted-foreground hover:text-foreground hover:bg-surface-elevated transition cursor-pointer",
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
                            "flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition duration-200 min-h-11",
                            focusRing,
                            isActive
                              ? "bg-primary/10 text-primary"
                              : "text-secondary-foreground hover:text-foreground hover:bg-surface-elevated"
                          )}
                        >
                          <NavIcon
                            iconKey={link.iconKey}
                            className={cn(
                              "w-4 h-4 shrink-0",
                              isActive ? "text-primary" : "text-muted-foreground"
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
                      <div className="flex items-start justify-between gap-3 px-1">
                        <div className="min-w-0">
                          <div className="font-semibold text-foreground text-sm leading-tight truncate">
                            {user.name}
                          </div>
                          <div className="text-xs text-muted-foreground truncate mt-0.5">
                            {getSignInName(user)}
                          </div>
                        </div>
                        <div
                          className={cn(
                            "inline-flex shrink-0 items-center px-2.5 py-0.5 text-xs font-medium border",
                            shape.badge,
                            getRoleBadgeColor(user.role)
                          )}
                        >
                          {roleLabel}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={handleLogout}
                        className={cn(btn.secondary, "w-full")}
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
