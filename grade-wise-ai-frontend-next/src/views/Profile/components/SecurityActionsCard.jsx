import { cn } from "@/lib/cn.js";
import { btn } from "@/lib/ui.js";
import Link from "next/link";
import { FaTachometerAlt, FaKey } from "react-icons/fa";

/** Without `onChangePassword`, for students without email, it says who can give them a new password. */
export default function SecurityActionsCard({ dashboardLink, onChangePassword }) {
  return (
    <div className="pt-6 border-t border-border">
      <h3 className="text-lg font-semibold text-foreground mb-4 flex items-center gap-2">
        <FaTachometerAlt className="text-primary" />
        Quick Actions
      </h3>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
        <Link
          href={dashboardLink}
          className={btn.primary}
        >
          <FaTachometerAlt />
          <span>Go to Dashboard</span>
        </Link>
        {onChangePassword ? (
          <button
            type="button"
            onClick={onChangePassword}
            className={cn(btn.secondary, "w-full")}
          >
            <FaKey />
            <span>Change Password</span>
          </button>
        ) : (
          <p className="self-center text-sm text-muted-foreground text-pretty">
            For a new password, ask the owner or an admin of your institute.
          </p>
        )}
      </div>
    </div>
  );
}
