import { cn } from "@/lib/cn.js";
import { btn, focusRing } from "@/lib/ui.js";
import Link from "next/link";
import { FaEye, FaEdit, FaChartBar, FaCopy } from "react-icons/fa";
import PageHeader from "@/components/layout/PageHeader.jsx";
import StatusBadge from "@/components/ui/StatusBadge.jsx";

function AssessmentHeader({ assessmentId, isExecuted = false, onClone, isCloning = false }) {
  return (
    <PageHeader
      eyebrow="Instructor Portal"
      title="Assessment Preview"
      description="See what the AI is asked for, and a sample of what students get."
      icon={FaEye}
      badge={<StatusBadge variant={isExecuted ? "success" : "warning"} label={isExecuted ? "In use" : "Draft"} />}
    >
      {onClone && (
        <button
          type="button"
          onClick={onClone}
          disabled={isCloning}
          className={cn(btn.secondary, focusRing)}
        >
          <FaCopy className="text-sm" />
          <span>{isCloning ? "Cloning..." : "Clone Assessment"}</span>
        </button>
      )}

      <Link
        href={`/instructor/assessments/${assessmentId}/edit`}
        className={cn(isExecuted ? btn.secondary : btn.primary, focusRing)}
      >
        <FaEdit className="text-sm" />
        <span>Edit Assessment</span>
      </Link>

      {isExecuted && (
        <Link
          href={`/instructor/assessments/${assessmentId}/analytics`}
          className={cn(btn.primary, focusRing)}
        >
          <FaChartBar className="text-sm" />
          <span>View Analytics</span>
        </Link>
      )}
    </PageHeader>
  );
}

export default AssessmentHeader;
