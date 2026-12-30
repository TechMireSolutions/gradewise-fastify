import { cn } from "@/lib/cn.js";
import { card } from "@/lib/ui.js";
import { FaCheckCircle, FaUsers } from "react-icons/fa";

export default function SuperAdminAnalyticsVerificationCard({
  users,
  verificationRate,
}) {
  return (
    <div className={cn(card, "@container shadow-2xl p-5 sm:p-8")}>
      <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-4 mb-4">
        <h2 className="text-lg font-bold text-foreground flex items-center gap-2">
          <FaCheckCircle className="text-sky-500 dark:text-sky-400" />
          Identity & Verification
        </h2>
        <span className="px-2.5 py-1 rounded-xl text-xs font-semibold bg-sky-500/15 text-sky-700 dark:text-sky-400 border border-sky-500/20 whitespace-nowrap">
          {verificationRate}% Verified
        </span>
      </div>

      <p className="text-xs text-muted-foreground mb-6 leading-relaxed">
        Verified email addresses vs pending activations across the institutional tenant.
      </p>

      <div className="grid grid-cols-2 gap-4">
        <div className="p-4 rounded-xl bg-input border border-border text-center">
          <FaCheckCircle className="w-6 h-6 mx-auto mb-2 text-emerald-500 dark:text-emerald-400" />
          <span className="text-2xl font-bold text-foreground block">{users.verified}</span>
          <span className="text-xs text-emerald-700 dark:text-emerald-400 font-medium">Verified Accounts</span>
        </div>
        <div className="p-4 rounded-xl bg-input border border-border text-center">
          <FaUsers className="w-6 h-6 mx-auto mb-2 text-amber-500 dark:text-amber-400" />
          <span className="text-2xl font-bold text-foreground block">{users.unverified}</span>
          <span className="text-xs text-amber-700 dark:text-amber-400 font-medium">Pending Verification</span>
        </div>
      </div>
    </div>
  );
}
