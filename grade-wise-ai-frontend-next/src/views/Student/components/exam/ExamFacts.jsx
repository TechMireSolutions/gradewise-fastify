import { panel } from "@/lib/ui.js";
import { cn } from "@/lib/cn.js";
import { formatTime } from "@/utils/examSession.js";
import { getShortenedSeconds, getWindowState } from "@/utils/examWindow.js";
import { formatDateTime } from "@/utils/formatDate.js";
import { getExamTranslation } from "@/utils/translations.js";

/** The one thing about the opening and closing times that matters now, or null. */
function getTimeNote(assessment, language, now) {
  const t = (key, values) => getExamTranslation(language, key, values);
  const state = getWindowState(assessment, now);
  if (state === "upcoming") return t("notOpenYet");
  if (state === "closed") return t("examClosed");
  const shortened = getShortenedSeconds(assessment, now);
  return shortened === null ? null : t("lateStart", { left: formatTime(shortened), full: formatTime(assessment.durationSeconds) });
}

/** What the student should know before starting: length, time limit, and whether the clock already runs. */
export default function ExamFacts({ assessment, language, now }) {
  if (!assessment?.questionCount) return null;

  const facts = [
    ["questionCount", assessment.questionCount],
    ["timeLimit", formatTime(assessment.durationSeconds)],
    assessment.opensAt && ["opensAt", formatDateTime(assessment.opensAt)],
    assessment.closesAt && ["closesAt", formatDateTime(assessment.closesAt)],
    getWindowState(assessment, now) === "upcoming" && ["opensIn", formatTime(Math.ceil((assessment.opensOn - now) / 1000))],
  ].filter(Boolean);
  const timeNote = assessment.hasPendingAttempt ? null : getTimeNote(assessment, language, now);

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
      {timeNote && <p className="text-sm font-medium text-amber-700 dark:text-amber-400 text-pretty">{timeNote}</p>}
      {assessment.hasPendingAttempt && (
        <p className="text-sm font-medium text-amber-700 dark:text-amber-400 text-pretty">
          {getExamTranslation(language, "resumeNote")}
        </p>
      )}
    </div>
  );
}
