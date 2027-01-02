"use client";

import { FaBook } from "react-icons/fa";
import { hasRole } from "@/config/roles.js";
import { page, pageInnerNarrow } from "@/lib/ui.js";
import { EmptyState, ErrorState } from "@/components/ui/index.js";
import { CardListSkeleton } from "@/components/dashboard/shared/index.js";
import MainLandmark from "@/components/layout/MainLandmark.jsx";
import PageHeader from "@/components/layout/PageHeader.jsx";
import ResultsSnapshot from "@/components/analytics/ResultsSnapshot.jsx";
import { useMyReport } from "@/hooks/useAnalytics.js";
import { toResultPoints } from "@/utils/analytics.js";
import { getResultsPath } from "@/utils/studentAssessments.js";
import { describeExams, groupExams } from "@/utils/studentExams.js";
import useNow from "@/hooks/useNow.js";
import useSourceFilter from "./hooks/useSourceFilter.js";
import useStudentDashboard from "./hooks/useStudentDashboard.js";
import ExamsToTake from "./components/ExamsToTake.jsx";
import FinishedExams from "./components/FinishedExams.jsx";
import NextExam from "./components/NextExam.jsx";
import SourceFilter from "./components/SourceFilter.jsx";

const STAFF_HINT =
  'Exams you create appear here. To take another exam you manage, open it in the Instructor dashboard and choose "Take this exam myself".';
const STUDENT_HINT = "You don't have any assessments assigned at this time. Check back later or contact your instructor.";

/** In the order a student needs it: what to do now, what comes after it, how it went, and the long view. */
function StudentDashboard() {
  const { user, assessments, loading, error, retry, retrying } = useStudentDashboard();
  const { data: report } = useMyReport();
  // Often enough for an exam to become available soon after it opens.
  const now = useNow(5_000);
  const filter = useSourceFilter(assessments);
  const groups = groupExams(filter.shown, now);

  return (
    <div className={page}>
      <MainLandmark className={pageInnerNarrow}>
        <PageHeader
          title="Your exams"
          description={loading || error ? "Take your assessments and see your results." : describeExams(groups)}
        >
          {filter.sources.length > 1 && <SourceFilter id="assessment-source" filter={filter} />}
        </PageHeader>

        {error ? (
          <ErrorState title="Could not load your assessments" message={error} onRetry={retry} retrying={retrying} />
        ) : loading ? (
          <CardListSkeleton count={3} />
        ) : assessments.length === 0 ? (
          <EmptyState
            icon={FaBook}
            title="No assessments yet"
            description={hasRole(user?.role, "instructor") ? STAFF_HINT : STUDENT_HINT}
          />
        ) : (
          <>
            {groups.next && <NextExam entry={groups.next} />}
            <ExamsToTake entries={groups.toTake} />
            <FinishedExams key={filter.source} entries={groups.finished} results={report?.results} />
            <ResultsSnapshot
              title="Your progress"
              figures={report}
              points={toResultPoints(report?.results)}
              chart={{ label: "Your results", detailColumn: "Assessment" }}
              href={getResultsPath()}
              linkText="All results"
            />
          </>
        )}
      </MainLandmark>
    </div>
  );
}

export default StudentDashboard;
