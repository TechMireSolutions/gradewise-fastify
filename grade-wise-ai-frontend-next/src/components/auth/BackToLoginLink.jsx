import Link from "next/link";
import { FaArrowLeft } from "react-icons/fa";
import { cn } from "@/lib/cn.js";
import { focusRing } from "@/lib/ui.js";

export default function BackToLoginLink() {
  return (
    <Link
      href="/login"
      className={cn(
        "inline-flex min-h-11 px-3 rounded-md items-center gap-2 text-primary hover:text-primary-hover font-medium text-sm transition-colors duration-150 cursor-pointer",
        focusRing
      )}
    >
      <FaArrowLeft className="text-xs" aria-hidden="true" />
      <span>Back to Login</span>
    </Link>
  );
}
