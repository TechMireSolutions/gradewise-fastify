import { cn } from "@/lib/cn.js";
import { focusRing } from "@/lib/ui.js";
import Link from "next/link";
import { FaArrowLeft } from "react-icons/fa";

export default function SetNewPasswordFooter() {
  return (
    <div className="mt-6 pt-6 border-t border-border flex flex-col items-center gap-1">
      <Link
        href="/login"
        className={cn(
          "inline-flex min-h-11 px-3 rounded-lg items-center gap-2 text-indigo-600 dark:text-indigo-400 hover:text-indigo-500 dark:hover:text-indigo-300 font-medium text-sm transition-colors duration-150 cursor-pointer",
          focusRing
        )}
      >
        <FaArrowLeft className="text-xs" aria-hidden="true" />
        <span>Back to Login</span>
      </Link>
      <Link
        href="/forgot-password"
        className={cn(
          "inline-flex min-h-11 px-3 rounded-lg items-center text-muted-foreground hover:text-foreground text-xs font-medium transition-colors duration-150 cursor-pointer",
          focusRing
        )}
      >
        Request a new reset link
      </Link>
    </div>
  );
}
