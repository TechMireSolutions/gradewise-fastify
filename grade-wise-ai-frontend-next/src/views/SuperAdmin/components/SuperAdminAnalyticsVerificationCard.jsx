import { FaCheckCircle, FaUsers } from "react-icons/fa";
import { AnalyticsCard, FigureTile } from "./SuperAdminAnalyticsParts.jsx";

export default function SuperAdminAnalyticsVerificationCard({ users, verificationRate }) {
  return (
    <AnalyticsCard
      icon={FaCheckCircle}
      iconClassName="text-sky-500 dark:text-sky-400"
      title="Identity & Verification"
      badge={
        <span className="px-2.5 py-1 rounded-xl text-xs font-semibold bg-sky-500/15 text-sky-700 dark:text-sky-400 border border-sky-500/20 whitespace-nowrap">
          {verificationRate}% Verified
        </span>
      }
      description="Verified email addresses vs pending activations across the institutional tenant."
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
