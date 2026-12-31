import { panel } from "@/lib/ui.js";
import { cn } from "@/lib/cn.js";
import { formatTime } from "@/utils/examSession.js";
import { getExamTranslation } from "@/utils/translations.js";

/** What the student should know before starting: length, time limit, and whether the clock already runs. */
export default function ExamFacts({ assessment, language }) {
  if (!assessment?.questionCount) return null;

  const facts = [
    ["questionCount", assessment.questionCount],
    ["timeLimit", formatTime(assessment.durationSeconds)],
  ];

  return (
    <div className="space-y-3">
      <dl className="grid grid-cols-2 gap-3">
        {facts.map(([key, value]) => (
          <div key={key} className={cn(panel, "text-center")}>
            <dt className="text-xs font-semibold text-muted-foreground">{getExamTranslation(language, key)}</dt>
            <dd className="mt-1 text-xl font-semibold text-foreground tabular-nums" dir="ltr">{value}</dd>
          </div>
        ))}
      </dl>
      {assessment.hasPendingAttempt && (
        <p className="text-sm font-medium text-amber-700 dark:text-amber-400 text-pretty">
          {getExamTranslation(language, "resumeNote")}
        </p>
      )}
    </div>
  );
}
