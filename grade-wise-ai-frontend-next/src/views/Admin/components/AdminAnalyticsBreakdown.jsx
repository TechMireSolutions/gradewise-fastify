import AdminAnalyticsLifecycleCard from "./AdminAnalyticsLifecycleCard.jsx";
import AdminAnalyticsAttemptsCard from "./AdminAnalyticsAttemptsCard.jsx";
import AdminAnalyticsDemographicsCard from "./AdminAnalyticsDemographicsCard.jsx";
import AdminAnalyticsVerificationCard from "./AdminAnalyticsVerificationCard.jsx";

export default function AdminAnalyticsBreakdown({
  users,
  assessments,
  attempts,
  superAdminCount,
  executionRate,
  completionRate,
  verificationRate,
}) {
  return (
    /* Detailed Analytics Grid */
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mt-6 sm:mt-8">
      {/* 1. Assessments in use */}
      <AdminAnalyticsLifecycleCard
        assessments={assessments}
        executionRate={executionRate}
      />

      {/* 2. Examination Attempts & Completion */}
      <AdminAnalyticsAttemptsCard
        attempts={attempts}
        completionRate={completionRate}
      />

      {/* 3. User Demographic Distribution */}
      <AdminAnalyticsDemographicsCard
        users={users}
        superAdminCount={superAdminCount}
      />

      {/* 4. Verification & Platform Health */}
      <AdminAnalyticsVerificationCard
        users={users}
        verificationRate={verificationRate}
      />
    </div>
  );
}
