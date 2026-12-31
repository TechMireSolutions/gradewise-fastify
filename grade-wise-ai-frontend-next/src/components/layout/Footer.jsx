"use client";

import { SUPPORT_EMAIL } from "@/config/contact.js";
import { cn } from "@/lib/cn.js";
import { focusRing, headingGradient, nav } from "@/lib/ui.js";
import Link from "next/link";
import useAuthStore from "@/features/auth/store.js";
import { FaEnvelope, FaGraduationCap } from "react-icons/fa";

function LegalLinks() {
  return ["Terms", "Privacy"].map((label) => (
    <Link
      key={label}
      href={`/${label.toLowerCase()}`}
      className={cn("inline-flex min-h-11 items-center rounded-lg px-2 text-xs text-muted-foreground transition-colors hover:text-foreground", focusRing)}
    >
      {label}
    </Link>
  ));
}

function Footer() {
  const { user } = useAuthStore();
  const currentYear = new Date().getFullYear();

  if (user) {
    return (
      <footer
        className={cn(
          nav,
          "static border-b-0 border-t border-border text-foreground mt-auto pb-[calc(4rem+env(safe-area-inset-bottom,0px))] lg:pb-0"
        )}
      >
        <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-muted-foreground">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-6 w-6 items-center justify-center rounded-lg bg-gradient-to-br from-teal-600 to-indigo-600 text-white shrink-0">
              <FaGraduationCap className="text-xs" aria-hidden="true" />
            </span>
            <span className="font-semibold text-foreground">Gradewise AI</span>
            <span aria-hidden="true">·</span>
            <span>© {currentYear}</span>
          </div>
          <div className="flex flex-wrap items-center justify-center">
            <LegalLinks />
            <a
              href={`mailto:${SUPPORT_EMAIL}`}
              className={cn(
                "inline-flex items-center gap-1.5 min-h-11 px-2 rounded-lg text-muted-foreground hover:text-foreground transition-colors",
                focusRing
              )}
            >
              <FaEnvelope className="text-xs shrink-0" aria-hidden="true" />
              <span>{SUPPORT_EMAIL}</span>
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
      <div className="absolute inset-0 bg-gradient-to-r from-indigo-600/5 via-violet-600/5 to-indigo-600/5 pointer-events-none" />

      <div className="relative w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-6">
          <div className="text-center md:text-start">
            <div className="flex items-center justify-center md:justify-start gap-2.5 mb-2">
              <div className="p-2 rounded-xl bg-gradient-to-br from-teal-600 to-indigo-600 shadow-md shadow-teal-500/20 flex items-center justify-center shrink-0">
                <FaGraduationCap className="text-white text-sm" aria-hidden="true" />
              </div>
              <span className={cn("text-xl font-bold tracking-tight", headingGradient)}>
                Gradewise AI
              </span>
            </div>
            <p className="text-muted-foreground text-sm leading-relaxed max-w-md mx-auto md:mx-0 text-pretty">
              Intelligent assessment creation, evaluation, and explainable feedback for modern educators and learners.
            </p>
          </div>

          <div className="flex flex-col items-center md:items-end gap-2">
            <a
              href={`mailto:${SUPPORT_EMAIL}`}
              className={cn(
                "inline-flex items-center gap-2 px-4 min-h-11 bg-input border border-border rounded-xl text-sm text-secondary-foreground hover:text-foreground hover:border-indigo-500/30 transition duration-200",
                focusRing
              )}
            >
              <FaEnvelope className="text-sm shrink-0" aria-hidden="true" />
              <span>{SUPPORT_EMAIL}</span>
            </a>
            <div className="flex">
              <LegalLinks />
            </div>
            <p className="text-xs text-muted-foreground">
              © {currentYear} Gradewise AI. All rights reserved.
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
              className="text-indigo-700 dark:text-indigo-400 underline hover:opacity-80 font-medium"
            >
              Privacy Policy
            </a>{" "}
            and{" "}
            <a
              href="https://policies.google.com/terms"
              target="_blank"
              rel="noopener noreferrer"
              className="text-indigo-700 dark:text-indigo-400 underline hover:opacity-80 font-medium"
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
