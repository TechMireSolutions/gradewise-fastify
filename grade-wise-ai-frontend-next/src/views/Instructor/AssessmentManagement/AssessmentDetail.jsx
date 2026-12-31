"use client";

import { cn } from "@/lib/cn.js";
import { btn, card, page, pageInner } from "@/lib/ui.js";
import Link from "next/link";
import { PageLoader } from "@/components/ui/index.js";
import { FaArrowLeft } from "react-icons/fa";
import AmbientBackground from "@/components/layout/AmbientBackground.jsx";
import ErrorState from "@/components/ui/ErrorState.jsx";
import PageHeader from "@/components/layout/PageHeader.jsx";
import MainLandmark from "@/components/layout/MainLandmark.jsx";
import useAssessmentDetail from "./hooks/useAssessmentDetail.js";
import AssessmentDetailHeader from "./components/AssessmentDetailHeader.jsx";
import AssessmentBasicInfo from "./components/AssessmentBasicInfo.jsx";
import AssessmentBlocksDisplay from "./components/AssessmentBlocksDisplay.jsx";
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
        <AmbientBackground />
        <MainLandmark className={pageInner}>
          <PageHeader eyebrow="Instructor Portal" title="Assessment Details">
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
      <AmbientBackground />

      <MainLandmark className={pageInner}>
        {/* Header Section */}
        <div className={cn(card, "shadow-xl overflow-hidden mb-8")}>
          <AssessmentDetailHeader
            assessment={currentAssessment}
            isCloning={isCloning}
            onClone={handleClone}
            takeMyself={takeMyself}
            onOpenPaper={dialogs.openPaper}
            onDelete={dialogs.requestDelete}
          />

          <div className="p-6 sm:p-8 space-y-8">
            {/* Basic Info & Timeline */}
            <AssessmentBasicInfo assessment={currentAssessment} />

            {/* Question Blocks */}
            <div className="border-t border-border" />
            <AssessmentBlocksDisplay blocks={currentAssessment.question_blocks} />

          </div>
        </div>
      </MainLandmark>

      <AssessmentDialogs dialogs={dialogs} modal={modal} onCloseModal={closeModal} />
    </div>
  );
}
