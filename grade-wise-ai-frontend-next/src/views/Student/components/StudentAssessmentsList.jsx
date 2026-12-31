import { FaBook } from "react-icons/fa";
import {
  DashboardSectionCard,
  CardListSkeleton,
} from "@/components/dashboard/shared/index.js";
import EmptyState from "@/components/ui/EmptyState.jsx";
import useSourceFilter from "../hooks/useSourceFilter.js";
import SourceFilter from "./SourceFilter.jsx";
import StudentAssessmentCard from "./StudentAssessmentCard.jsx";

export default function StudentAssessmentsList({
  assessments = [],
  loading = false,
  isStaff = false,
  now,
}) {
  const filter = useSourceFilter(assessments);

  return (
    <DashboardSectionCard
      title="Your Assessments"
      icon={FaBook}
      actions={filter.sources.length > 1 && <SourceFilter id="assessment-source" filter={filter} />}
    >
      {loading ? (
        <CardListSkeleton count={3} />
      ) : assessments.length > 0 ? (
        <div className="space-y-4">
          {filter.shown.map((assessment) => (
            <StudentAssessmentCard
              key={assessment.id}
              assessment={assessment}
              now={now}
            />
          ))}
        </div>
      ) : (
        <EmptyState
          icon={FaBook}
          title="No assessments yet"
          description={
            isStaff
              ? 'Exams you create appear here. To take another exam you manage, open it in the Instructor dashboard and choose "Take this exam myself".'
              : "You don't have any assessments assigned at this time. Check back later or contact your instructor."
          }
          className="shadow-none border-0 bg-transparent py-12"
        />
      )}
    </DashboardSectionCard>
  );
}
