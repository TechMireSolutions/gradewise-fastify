import { detectUrdu } from "@/utils/translations.js";
import { cn } from "@/lib/cn.js";
import { card, iconBadge } from "@/lib/ui.js";
import { FaFileAlt } from "react-icons/fa";

function AssessmentInfoCard({ assessment }) {
  return (
    <div className={cn("mb-6", card, "p-4", "sm:p-6")}>
      <div className="flex items-start gap-4">
        <div className={iconBadge}>
          <FaFileAlt className="text-xl" aria-hidden="true" />
        </div>
        <div className="flex-1 min-w-0">
          <h2 className="text-xl sm:text-2xl font-semibold text-foreground mb-2 break-words">
            <bdi lang={detectUrdu(assessment.title)}>{assessment.title}</bdi>
          </h2>
          {assessment.prompt && (
            <p dir="auto" lang={detectUrdu(assessment.prompt)} className="text-xs text-muted-foreground line-clamp-2">
              {assessment.prompt}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

export default AssessmentInfoCard;
