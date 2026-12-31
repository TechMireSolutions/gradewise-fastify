import { FaCheckCircle, FaUsers } from "react-icons/fa";
import { AnalyticsCard, FigureTile } from "./SuperAdminAnalyticsParts.jsx";

export default function SuperAdminAnalyticsVerificationCard({ users, verificationRate }) {
  return (
    <AnalyticsCard
      icon={FaCheckCircle}
      iconClassName="text-primary"
      title="Verified Accounts"
      badge={
        <span className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-primary/10 text-primary border border-primary/25 whitespace-nowrap">
          {verificationRate}% Verified
        </span>
      }
      description="Accounts that have confirmed their email address or chosen their own password, and those that have not."
    >
      <div className="grid grid-cols-2 gap-4">
        <FigureTile
          icon={FaCheckCircle}
          iconClassName="text-emerald-500 dark:text-emerald-400"
          value={users.verified}
          label="Verified Accounts"
          labelClassName="text-emerald-700 dark:text-emerald-400"
        />
        <FigureTile
          icon={FaUsers}
          iconClassName="text-amber-500 dark:text-amber-400"
          value={users.unverified}
          label="Pending Verification"
          labelClassName="text-amber-700 dark:text-amber-400"
        />
      </div>
    </AnalyticsCard>
  );
}
