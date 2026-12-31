import { FaExclamationTriangle, FaFileAlt } from "react-icons/fa";
import { cn } from "@/lib/cn.js";
import StatusBadge from "@/components/ui/StatusBadge.jsx";

/**
 * Shows how questions map to the linked content: each has its own page, or its own
 * part of a page, or a warning explains that there is too little of it.
 */
export default function PageCoverageNotice({ coverage, className = "" }) {
  if (!coverage || !coverage.available) return null;

  if (coverage.warning) {
    return (
      <div
        role="status"
        className={cn(
          "flex items-start gap-2.5 rounded-lg border border-amber-500/20 bg-amber-500/15 px-3.5 py-2.5 text-xs text-amber-700 dark:text-amber-400",
          className
        )}
      >
        <FaExclamationTriangle className="mt-0.5 shrink-0" aria-hidden="true" />
        <p className="text-pretty">{coverage.warning}</p>
      </div>
    );
  }

  const [one, many] = coverage.unit === "pages" ? ["page", "pages"] : ["part of the content", "parts"];
  return (
    <StatusBadge variant="success" className={className}>
      <FaFileAlt aria-hidden="true" />
      1 question per {one} · {coverage.used} random {many} of {coverage.available}
    </StatusBadge>
  );
}
