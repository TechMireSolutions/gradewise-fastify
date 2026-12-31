"use client";

import { hasRole } from "@/config/roles.js";
import { page, pageInner } from "@/lib/ui.js";
import { ErrorState } from "@/components/ui/index.js";
import MainLandmark from "@/components/layout/MainLandmark.jsx";
import useNow from "@/hooks/useNow.js";
import useStudentDashboard from "./hooks/useStudentDashboard.js";
import StudentHeader from "./components/StudentHeader.jsx";
import ExamTimetable from "./components/ExamTimetable.jsx";
import StudentStats from "./components/StudentStats.jsx";
import StudentAssessmentsList from "./components/StudentAssessmentsList.jsx";

function StudentDashboard() {
  const { user, assessments, stats, loading, error, retry, retrying } = useStudentDashboard();
  // Often enough for an exam to become available soon after it opens.
  const now = useNow(5_000);

  return (
    <div className={page}>
      <MainLandmark className={pageInner}>
        <StudentHeader userName={user?.name} />

        {error ? (
          <ErrorState title="Could not load your assessments" message={error} onRetry={retry} retrying={retrying} />
        ) : (
          <>
            <StudentStats stats={stats} loading={loading} />
            <ExamTimetable assessments={assessments} now={now} />
            <StudentAssessmentsList
              assessments={assessments}
              loading={loading}
              now={now}
              isStaff={hasRole(user?.role, "instructor")}
            />
          </>
        )}
      </MainLandmark>
    </div>
  );
}

export default StudentDashboard;
