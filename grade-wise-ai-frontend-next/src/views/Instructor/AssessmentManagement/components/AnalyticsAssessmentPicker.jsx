"use client";

import { cn } from "@/lib/cn.js";
import { card, focusRing } from "@/lib/ui.js";
import StatusBadge from "@/components/ui/StatusBadge.jsx";
import EmptyState from "@/components/ui/EmptyState";
import { formatDate } from "@/utils/formatDate.js";
import { FaList, FaCalendarAlt, FaCheckCircle, FaChartBar } from "react-icons/fa";

export default function AnalyticsAssessmentPicker({
  assessments = [],
  selectedAssessmentId,
  onSelectAssessment,
  showOwner = false,
}) {
  return (
    <div className={cn(card, "overflow-hidden")}>
      <div className="px-6 py-4 border-b border-border bg-input flex items-center gap-3">
        <div className="p-2 rounded-lg bg-primary/10 border border-primary/25">
          <FaList className="text-primary text-sm" />
        </div>
        <h2 className="text-xl font-semibold text-foreground">Assessments in Use</h2>
      </div>
      <div className="p-6 sm:p-8">
        {assessments.length > 0 ? (
          <div className="space-y-4">
            {assessments.map((assessment) => {
              const isSelected = assessment.id === Number(selectedAssessmentId);
              const createdRaw = assessment.createdAt ?? assessment.created_at;
              const createdLabel = createdRaw ? formatDate(createdRaw) : "—";
              const completedCount =
                assessment.completedCount ?? assessment.completed_attempts ?? 0;
              return (
                <button
                  key={assessment.id}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => onSelectAssessment(assessment.id)}
                  className={cn(
                    "w-full text-start p-5 sm:p-6 rounded-lg border cursor-pointer transition duration-200",
                    focusRing,
                    isSelected
                      ? "border-primary/60 bg-primary/10 ring-1 ring-primary/30"
                      : "border-border bg-input hover:border-primary/30 hover:bg-surface-elevated/40"
                  )}
                >
                  <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4">
                    <div className="flex-1">
                      <h3 className="text-lg sm:text-xl font-semibold text-foreground mb-2">
                        {assessment.title}
                      </h3>
                      {assessment.toReview > 0 && (
                        <StatusBadge variant="warning" size="sm" className="mb-2">
                          {assessment.toReview} to review
                        </StatusBadge>
                      )}
                      {showOwner && (
                        <p className="mb-1 text-sm text-secondary-foreground">Instructor: {assessment.instructorName}</p>
                      )}
                      <div className="flex items-center text-sm text-muted-foreground">
                        <FaCalendarAlt className="me-2 text-primary" aria-hidden="true" />
                        Created: {createdLabel}
                      </div>
                    </div>
                    <div className="text-center sm:text-end bg-card border border-border rounded-lg px-6 py-3">
                      <div className="text-3xl font-semibold text-foreground flex items-center justify-center sm:justify-end gap-2 leading-none">
                        <FaCheckCircle className="text-emerald-700 dark:text-emerald-400 text-xl" aria-hidden="true" />
                        {completedCount}
                      </div>
                      <p className="text-xs text-muted-foreground mt-1">Completed</p>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        ) : (
          <EmptyState
            icon={FaChartBar}
            title="No results yet"
            description={
              showOwner
                ? "Results appear here once a student starts an assessment."
                : "Results appear here once a student starts one of your assessments. Enroll students to get going."
            }
          />
        )}
      </div>
    </div>
  );
}
