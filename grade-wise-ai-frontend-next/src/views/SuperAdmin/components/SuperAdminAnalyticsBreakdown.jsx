import SuperAdminAnalyticsLifecycleCard from "./SuperAdminAnalyticsLifecycleCard.jsx";
import SuperAdminAnalyticsAttemptsCard from "./SuperAdminAnalyticsAttemptsCard.jsx";
import SuperAdminAnalyticsDemographicsCard from "./SuperAdminAnalyticsDemographicsCard.jsx";
import SuperAdminAnalyticsVerificationCard from "./SuperAdminAnalyticsVerificationCard.jsx";

export default function SuperAdminAnalyticsBreakdown({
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
      {/* 1. Assessment Lifecycle & Execution */}
      <SuperAdminAnalyticsLifecycleCard
        assessments={assessments}
        executionRate={executionRate}
      />

      {/* 2. Examination Attempts & Completion */}
      <SuperAdminAnalyticsAttemptsCard
        attempts={attempts}
        completionRate={completionRate}
      />

      {/* 3. User Demographic Distribution */}
      <SuperAdminAnalyticsDemographicsCard
        users={users}
        superAdminCount={superAdminCount}
      />

      {/* 4. Verification & Platform Health */}
      <SuperAdminAnalyticsVerificationCard
        users={users}
        verificationRate={verificationRate}
      />
    </div>
  );
}
