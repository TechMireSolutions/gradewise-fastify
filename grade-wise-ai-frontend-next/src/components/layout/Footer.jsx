"use client";

import SiteName from "@/components/SiteName.jsx";
import usePublicSettings from "@/hooks/usePublicSettings.js";
import { cn } from "@/lib/cn.js";
import { focusRing, nav } from "@/lib/ui.js";
import Link from "next/link";
import { usePathname } from "next/navigation";
import BrandMark from "./BrandMark.jsx";
import { getBottomNavItems } from "./navLinks.js";
import useAuthStore from "@/features/auth/store.js";
import { FaEnvelope } from "react-icons/fa";

function LegalLinks() {
  return ["Terms", "Privacy"].map((label) => (
    <Link
      key={label}
      href={`/${label.toLowerCase()}`}
      className={cn("inline-flex min-h-11 items-center rounded-md px-2 text-xs text-muted-foreground transition-colors hover:text-foreground", focusRing)}
    >
      {label}
    </Link>
  ));
}

function Footer() {
  const { user } = useAuthStore();
  const { supportEmail } = usePublicSettings().contact;
  // The phone navigation covers the end of the page.
  const hasBottomNav = getBottomNavItems(user, usePathname()).length > 0;
  const currentYear = new Date().getFullYear();

  if (user) {
    return (
      <footer
        className={cn(
          nav,
          "static border-b-0 border-t border-border text-foreground mt-auto",
          hasBottomNav && "pb-[calc(4rem+env(safe-area-inset-bottom,0px))] lg:pb-0"
        )}
      >
        <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-muted-foreground">
          <div className="flex items-center gap-2">
            <BrandMark className="size-6" />
            <span className="font-semibold text-foreground"><SiteName /></span>
            <span aria-hidden="true">·</span>
            <span>© {currentYear}</span>
          </div>
          <div className="flex flex-wrap items-center justify-center">
            <LegalLinks />
            <a
              href={`mailto:${supportEmail}`}
              className={cn(
                "inline-flex items-center gap-1.5 min-h-11 px-2 rounded-md text-muted-foreground hover:text-foreground transition-colors",
                focusRing
              )}
            >
              <FaEnvelope className="text-xs shrink-0" aria-hidden="true" />
              <span>{supportEmail}</span>
            </a>
          </div>
        </div>
      </footer>
    );
  }

  return (
    <footer
      className={cn(
        nav,
        "static border-b-0 border-t border-border text-foreground relative overflow-hidden mt-auto"
      )}
    >
      <div className="relative w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-6">
          <div className="text-center md:text-start">
            <div className="flex items-center justify-center md:justify-start gap-2.5 mb-2">
              <BrandMark className="size-7" />
              <span className={cn("text-lg font-semibold text-foreground")}>
                <SiteName />
              </span>
            </div>
            <p className="text-muted-foreground text-sm leading-relaxed max-w-md mx-auto md:mx-0 text-pretty">
              Build an exam, give every student their own paper, and send back marks with reasons.
            </p>
          </div>

          <div className="flex flex-col items-center md:items-end gap-2">
            <a
              href={`mailto:${supportEmail}`}
              className={cn(
                "inline-flex items-center gap-2 px-4 min-h-11 bg-input border border-border rounded-lg text-sm text-secondary-foreground hover:text-foreground hover:border-primary/30 transition duration-200",
                focusRing
              )}
            >
              <FaEnvelope className="text-sm shrink-0" aria-hidden="true" />
              <span>{supportEmail}</span>
            </a>
            <div className="flex">
              <LegalLinks />
            </div>
            <p className="text-xs text-muted-foreground">
              © {currentYear} <SiteName />. All rights reserved.
            </p>
          </div>
        </div>

        <div className="border-t border-border mt-6 pt-5">
          <p className="text-xs text-muted-foreground text-center leading-relaxed">
            This site is protected by reCAPTCHA and the Google{" "}
            <a
              href="https://policies.google.com/privacy"
              target="_blank"
              rel="noopener noreferrer"
              className="text-primary underline hover:opacity-80 font-medium"
            >
              Privacy Policy
            </a>{" "}
            and{" "}
            <a
              href="https://policies.google.com/terms"
              target="_blank"
              rel="noopener noreferrer"
              className="text-primary underline hover:opacity-80 font-medium"
            >
              Terms of Service
            </a>{" "}
            apply.
          </p>
        </div>
      </div>
    </footer>
  );
}

export default Footer;
