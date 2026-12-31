import { cn } from "@/lib/cn.js";
import { accentPanel, card } from "@/lib/ui.js";
import StatusBadge from "@/components/ui/StatusBadge.jsx";
import { getSignInName } from "@/utils/signInName.js";

export default function ProfileCard({ user, theme, RoleIcon }) {
  return (
    <div className={cn(card, "overflow-hidden")}>
      {/* Avatar area */}
      <div className="px-6 py-8 text-center border-b border-border">
        <div className={cn(accentPanel, "w-20 h-20 sm:w-24 sm:h-24 rounded-full", "flex items-center justify-center mx-auto mb-4")}>
          <RoleIcon className="text-3xl text-muted-foreground" />
        </div>
        <h2 className="text-xl sm:text-2xl font-semibold text-foreground mb-1 leading-tight text-balance">
          {user.name}
        </h2>
        <p className={cn("text-muted-foreground", "text-sm", "break-all", "leading-relaxed")}>
          {getSignInName(user)}
        </p>
      </div>

      <div className="p-6 sm:p-8">
        <div className="flex flex-col items-center gap-4">
          {/* Role badge */}
          <span className={`inline-flex items-center gap-2 border px-2.5 py-1 text-xs font-medium rounded-md whitespace-nowrap ${theme.badge}`}>
            <RoleIcon className="text-xs" />
            {theme.label}
          </span>

          {user.email && typeof user.verified === "boolean" && (
            <StatusBadge
              size="md"
              variant={user.verified ? "success" : "warning"}
              label={user.verified ? "Email verified" : "Email not verified"}
            />
          )}
        </div>
      </div>
    </div>
  );
}
