"use client";

import { cn } from "@/lib/cn.js";
import { btn, card, page, pageInner } from "@/lib/ui.js";
import Link from "next/link";
import { PageLoader } from "@/components/ui/index.js";
import { FaArrowLeft } from "react-icons/fa";
import ErrorState from "@/components/ui/ErrorState.jsx";
import PageHeader from "@/components/layout/PageHeader.jsx";
import MainLandmark from "@/components/layout/MainLandmark.jsx";
import useAssessmentDetail from "./hooks/useAssessmentDetail.js";
import AssessmentDetailHeader from "./components/AssessmentDetailHeader.jsx";
import AssessmentBasicInfo from "./components/AssessmentBasicInfo.jsx";
import AssessmentBlocksDisplay from "./components/AssessmentBlocksDisplay.jsx";
import AssessmentSources from "./components/AssessmentSources.jsx";
import AssessmentPassages from "./components/AssessmentPassages.jsx";
import AssessmentDialogs from "./components/AssessmentDialogs.jsx";

export default function AssessmentDetail() {
  const {
    currentAssessment,
    isLoading,
    error,
    loadAssessment,
    isCloning,
    handleClone,
    takeMyself,
    dialogs,
    modal,
    closeModal,
  } = useAssessmentDetail();

  if (isLoading) {
    return <PageLoader message="Loading assessment..." />;
  }

  if (error || !currentAssessment) {
    return (
      <div className={page}>
        <MainLandmark className={pageInner}>
          <PageHeader title="Assessment Details">
            <Link href="/instructor/assessments" className={btn.secondary}>
              <FaArrowLeft aria-hidden="true" /> Back to Assessments
            </Link>
          </PageHeader>
          <ErrorState title="Could not load this assessment" message={error ?? undefined} onRetry={loadAssessment} />
        </MainLandmark>
      </div>
    );
  }

  return (
    <div className={page}>
      <MainLandmark className={pageInner}>
        <AssessmentDetailHeader
          assessment={currentAssessment}
          isCloning={isCloning}
          onClone={handleClone}
          takeMyself={takeMyself}
          onOpenPaper={dialogs.openPaper}
          onDelete={dialogs.requestDelete}
        />
        {/* Parts that have nothing to show leave no line behind. */}
        <div className={cn(card, "divide-y divide-border *:p-4 sm:*:p-6")}>
          <AssessmentBlocksDisplay blocks={currentAssessment.question_blocks} />
          <AssessmentPassages passages={currentAssessment.passages} />
          <AssessmentSources assessment={currentAssessment} />
          <AssessmentBasicInfo assessment={currentAssessment} />
        </div>
      </MainLandmark>

      <AssessmentDialogs dialogs={dialogs} modal={modal} onCloseModal={closeModal} />
    </div>
  );
}
