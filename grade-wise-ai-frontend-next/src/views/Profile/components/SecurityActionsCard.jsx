import { cn } from "@/lib/cn.js";
import { btn } from "@/lib/ui.js";
import Link from "next/link";
import { FaTachometerAlt, FaKey } from "react-icons/fa";

export default function SecurityActionsCard({ dashboardLink, onChangePassword }) {
  return (
    <div className="pt-6 border-t border-border">
      <h4 className="text-lg font-bold text-foreground mb-4 flex items-center gap-2">
        <FaTachometerAlt className="text-indigo-500 dark:text-indigo-400" />
        Quick Actions
      </h4>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
        <Link
          href={dashboardLink}
          className={cn(btn.primary, "flex items-center justify-center gap-2 px-5 py-3", "min-h-[44px]")}
        >
          <FaTachometerAlt />
          <span>Go to Dashboard</span>
        </Link>
        <button
          type="button"
          onClick={onChangePassword}
          className={cn(btn.secondary, "flex items-center justify-center gap-2 w-full")}
        >
          <FaKey />
          <span>Change Password</span>
        </button>
      </div>
    </div>
  );
}
