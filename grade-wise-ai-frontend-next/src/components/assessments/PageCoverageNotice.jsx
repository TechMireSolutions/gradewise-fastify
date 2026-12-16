import { FaExclamationTriangle, FaFilePdf } from "react-icons/fa";
import { cn } from "@/lib/cn.js";
import StatusBadge from "@/components/ui/StatusBadge.jsx";

/**
 * Shows how questions map to PDF pages: one question per randomly chosen page,
 * or a warning when the linked PDF has fewer readable pages than questions.
 */
export default function PageCoverageNotice({ coverage, className = "" }) {
  if (!coverage || !coverage.pagesAvailable) return null;

  if (coverage.warning) {
    return (
      <div
        role="status"
        className={cn(
          "flex items-start gap-2.5 rounded-xl border border-amber-500/20 bg-amber-500/15 px-3.5 py-2.5 text-xs text-amber-700 dark:text-amber-400",
          className
        )}
      >
        <FaExclamationTriangle className="mt-0.5 shrink-0" aria-hidden="true" />
        <p className="text-pretty">{coverage.warning}</p>
      </div>
    );
  }

  return (
    <StatusBadge variant="success" className={className}>
      <FaFilePdf aria-hidden="true" />
      1 question per page · {coverage.pagesUsed} random pages of {coverage.pagesAvailable}
    </StatusBadge>
  );
}
