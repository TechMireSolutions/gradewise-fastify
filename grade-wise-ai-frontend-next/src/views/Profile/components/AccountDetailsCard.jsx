import { cn } from "@/lib/cn.js";
import { card, cardHeader } from "@/lib/ui.js";
import { FaUser, FaEnvelope, FaShieldAlt } from "react-icons/fa";
import SecurityActionsCard from "./SecurityActionsCard.jsx";
import { getSignInName } from "@/utils/signInName.js";

function InfoField({ icon: Icon, label, children }) {
  return (
    <div>
      <p className="flex items-center gap-2 text-muted-foreground text-sm font-medium mb-1.5">
        <Icon className="text-xs" aria-hidden="true" />
        {label}
      </p>
      <div className="bg-input border border-border px-4 py-3 rounded-lg">{children}</div>
    </div>
  );
}

export default function AccountDetailsCard({
  user,
  theme,
  RoleIcon,
  dashboardLink,
  onChangePassword,
}) {
  return (
    <div className={cn(card)}>
      {/* Card header */}
      <div className={cardHeader}>
        <h2 className="text-xl font-semibold text-foreground flex items-center gap-2">
          <FaUser className="text-primary" />
          Account Information
        </h2>
      </div>

      <div className="p-5 sm:p-8">
        <div className="space-y-6">
          {/* Info fields grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
            <InfoField icon={FaUser} label="Full Name">
              <p className="text-secondary-foreground font-semibold text-sm break-words">{user.name}</p>
            </InfoField>

            <InfoField icon={FaEnvelope} label={user.email ? "Email Address" : "Sign-in name"}>
              <p className="text-secondary-foreground font-semibold text-sm break-all">{getSignInName(user)}</p>
            </InfoField>

            <InfoField icon={FaShieldAlt} label="Role">
              <span
                className={cn(
                  "inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-lg whitespace-nowrap",
                  theme.badge
                )}
              >
                <RoleIcon className="text-xs" aria-hidden="true" />
                {theme.label}
              </span>
            </InfoField>
          </div>

          {/* Quick Actions */}
          <SecurityActionsCard
            dashboardLink={dashboardLink}
            onChangePassword={user.email ? onChangePassword : undefined}
          />
        </div>
      </div>
    </div>
  );
}
