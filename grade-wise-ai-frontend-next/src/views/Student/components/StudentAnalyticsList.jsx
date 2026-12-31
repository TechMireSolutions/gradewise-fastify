import { cn } from "@/lib/cn.js";
import { btnSm } from "@/lib/ui.js";
import { FaGraduationCap } from "react-icons/fa";
import StatusBadge from "@/components/ui/StatusBadge.jsx";
import EmptyState from "@/components/ui/EmptyState.jsx";
import { formatDate } from "@/utils/formatDate.js";
import { getSource } from "@/utils/studentAssessments.js";
import useSourceFilter from "../hooks/useSourceFilter.js";
import SourceFilter from "./SourceFilter.jsx";
import {
  DashboardSectionCard,
  CardListSkeleton,
} from "@/components/dashboard/shared/index.js";

export default function StudentAnalyticsList({
  assessments = [],
  selectedAttemptId,
  onSelect,
  loading = false,
}) {
  const filter = useSourceFilter(assessments);

  return (
    <DashboardSectionCard
      title="Completed Assessments"
      subtitle="Select an assessment to see your score and answers"
      icon={FaGraduationCap}
      actions={filter.sources.length > 1 && <SourceFilter id="results-source" filter={filter} />}
      className="max-w-5xl mx-auto"
    >
      {loading ? (
        <CardListSkeleton count={3} />
      ) : assessments.length > 0 ? (
        <div className="space-y-4">
          {filter.shown.map((a) => {
            const isSelected = selectedAttemptId === a.attemptId;

            return (
              <div
                key={a.id}
                style={{ contentVisibility: "auto", containIntrinsicSize: "auto 90px" }}
                className={cn(
                  "bg-card/60 border p-4 sm:p-5 rounded-xl flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 transition duration-200",
                  isSelected
                    ? "border-primary ring-1 ring-primary/30"
                    : "border-border hover:border-primary/30"
                )}
              >
                <div className="min-w-0 flex-1">
                  <h3 className="text-base sm:text-lg font-semibold text-foreground break-words">
                    {a.title || "Assessment"}
                  </h3>
                  <bdi className="block truncate text-sm text-muted-foreground">{getSource(a).label}</bdi>
                  <div className="flex items-center gap-2 mt-1">
                    <StatusBadge variant="success">Completed</StatusBadge>
                    <span className="text-xs text-muted-foreground">{formatDate(a.completedAt)}</span>
                  </div>
                </div>

                <button
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => onSelect(a.attemptId)}
                  className={cn(
                    btnSm.primary,
                    "w-full sm:w-auto"
                  )}
                  aria-label={`View results for ${a.title || "assessment"}`}
                >
                  {isSelected ? "Viewing results" : "View results"}
                </button>
              </div>
            );
          })}
        </div>
      ) : (
        <EmptyState
          icon={FaGraduationCap}
          title="No Completed Assessments"
          description="You have not completed any assessments yet. Start one from your dashboard."
        />
      )}
    </DashboardSectionCard>
  );
}
