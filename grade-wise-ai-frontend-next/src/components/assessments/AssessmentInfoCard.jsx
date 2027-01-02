import { detectUrdu } from "@/utils/translations.js";
import { cn } from "@/lib/cn.js";
import { card } from "@/lib/ui.js";

function AssessmentInfoCard({ assessment }) {
  return (
    <div className={cn("mb-6", card, "p-4", "sm:p-6")}>
      <h2 className="text-lg font-semibold text-foreground break-words sm:text-xl">
        <bdi lang={detectUrdu(assessment.title)}>{assessment.title}</bdi>
      </h2>
      {assessment.prompt && (
        <p dir="auto" lang={detectUrdu(assessment.prompt)} className="mt-1 max-w-prose text-sm text-muted-foreground line-clamp-2">
          {assessment.prompt}
        </p>
      )}
    </div>
  );
}

export default AssessmentInfoCard;
