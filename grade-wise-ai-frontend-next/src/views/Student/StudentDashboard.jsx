"use client";

import { hasRole } from "@/config/roles.js";
import { page, pageInner } from "@/lib/ui.js";
import { ErrorState } from "@/components/ui/index.js";
import AmbientBackground from "@/components/layout/AmbientBackground.jsx";
import MainLandmark from "@/components/layout/MainLandmark.jsx";
import useStudentDashboard from "./hooks/useStudentDashboard.js";
import StudentHeader from "./components/StudentHeader.jsx";
import StudentStats from "./components/StudentStats.jsx";
import StudentAssessmentsList from "./components/StudentAssessmentsList.jsx";

function StudentDashboard() {
  const { user, assessments, stats, loading, error, retry, retrying } = useStudentDashboard();

  return (
    <div className={page}>
      <AmbientBackground />

      <MainLandmark className={pageInner}>
        <StudentHeader userName={user?.name} />

        {error ? (
          <ErrorState title="Could not load your assessments" message={error} onRetry={retry} retrying={retrying} />
        ) : (
          <>
            <StudentStats stats={stats} loading={loading} />
            <StudentAssessmentsList
              assessments={assessments}
              loading={loading}
              isStaff={hasRole(user?.role, "instructor")}
            />
          </>
        )}
      </MainLandmark>
    </div>
  );
}

export default StudentDashboard;
