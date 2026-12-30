import { cn } from "@/lib/cn.js";
import { btnLg, eyebrowPill } from "@/lib/ui.js";
import Link from "next/link";
import { FaBolt, FaRocket, FaArrowRight } from "react-icons/fa";

export default function HomeCta({ user }) {
  return (
    <section className="relative py-16 sm:py-20 lg:py-24">
      <div className="absolute inset-0 pointer-events-none" aria-hidden="true">
        <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-indigo-400/30 to-transparent dark:via-indigo-500/30" />
        <div className="absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-violet-400/30 to-transparent dark:via-violet-500/30" />
      </div>

      <div className="relative max-w-4xl mx-auto text-center px-4 sm:px-6 lg:px-8">
        <div className={cn(eyebrowPill, "mb-6", "sm:mb-8")}>
          <FaBolt className="text-amber-500 dark:text-amber-400 text-xs" />
          <span>For students and instructors</span>
        </div>
        <h2 className={cn("text-2xl", "sm:text-3xl", "md:text-4xl", "font-bold", "text-foreground", "mb-4", "sm:mb-6", "leading-tight", "tracking-tight", "px-4")}>
          Ready to start?
        </h2>
        <p className={cn("text-base", "sm:text-lg", "text-muted-foreground", "mb-8", "sm:mb-10", "max-w-2xl", "mx-auto", "leading-relaxed", "px-4")}>
          Students can create an account here. Instructor accounts are created by an administrator.
        </p>
        {!user && (
          <Link href="/signup" className={cn(btnLg.primary, "w-full sm:w-auto")}>
            <FaRocket />
            Create student account
            <FaArrowRight />
          </Link>
        )}
      </div>
    </section>
  );
}
