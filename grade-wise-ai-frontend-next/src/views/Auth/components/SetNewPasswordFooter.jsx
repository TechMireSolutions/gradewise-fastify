import { cn } from "@/lib/cn.js";
import { focusRing } from "@/lib/ui.js";
import Link from "next/link";
import { BackToLoginLink } from "@/components/auth/index.js";

export default function SetNewPasswordFooter() {
  return (
    <div className="mt-6 pt-6 border-t border-border flex flex-col items-center gap-1">
      <BackToLoginLink />
      <Link
        href="/forgot-password"
        className={cn(
          "inline-flex min-h-11 px-3 rounded-md items-center text-muted-foreground hover:text-foreground text-xs font-medium transition-colors duration-150 cursor-pointer",
          focusRing
        )}
      >
        Request a new reset link
      </Link>
    </div>
  );
}
