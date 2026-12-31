"use client";

import { page, pageInnerNarrow } from "@/lib/ui.js";
import { useState } from "react";
import { useRouter } from "next/navigation";
import useAssessmentStore from "@/features/assessments/store.js";
import { Button, Modal } from "@/components/ui/index.js";
import { assessmentSchema } from "@/schemas/assessmentSchemas.js";
import { FiArrowLeft, FiZap, FiEye, FiUsers, FiPlusCircle, FiList } from "react-icons/fi";
import AmbientBackground from "@/components/layout/AmbientBackground.jsx";
import MainLandmark from "@/components/layout/MainLandmark.jsx";
import useModal from "@/hooks/useModal.js";
import useAssessmentForm from "./hooks/useAssessmentForm.js";
import { hasWrittenBlocks } from "./utils/assessmentBuilderUtils.js";
import AssessmentTemplatesBar from "./components/AssessmentTemplatesBar.jsx";
import AssessmentFormSections from "./components/AssessmentFormSections.jsx";
import NoticeModal from "@/components/ui/NoticeModal.jsx";
import PageHeader from "@/components/layout/PageHeader.jsx";

export default function CreateAssessment() {
  const router = useRouter();
  const { createAssessment } = useAssessmentStore();
  const { modal, showModal, closeModal } = useModal();
  const [isProcessing, setIsProcessing] = useState(false);
  const [createdAssessment, setCreatedAssessment] = useState(null);

  const {
    activePreset,
    applyPreset,
    draftRestored,
    clearDraft,
    resetForm,
    getSubmission,
    validateForSubmit,
    sectionProps,
  } = useAssessmentForm({ enableDraft: true });

  const handleSubmit = async (e) => {
    e.preventDefault();

    const builderCheck = validateForSubmit();
    if (!builderCheck.valid) return;

    const submission = getSubmission();
    const validationResult = assessmentSchema.safeParse(submission);

    if (!validationResult.success) {
      showModal(
        "error",
        "Validation Error",
        validationResult.error.issues?.[0]?.message || "Invalid assessment form data."
      );
      return;
    }

    setIsProcessing(true);

    const payload = {
      ...submission,
      questionBlocks: submission.questionBlocks.map((block) => ({
        questionType: block.questionType,
        questionCount: block.questionCount,
        durationPerQuestion: block.durationPerQuestion,
        ...(block.questionType === "multiple_choice" ? { numOptions: block.numOptions } : {}),
        leftCount: block.questionType === "matching" ? block.leftCount : undefined,
        rightCount: block.questionType === "matching" ? block.rightCount : undefined,
        positiveMarks: block.positiveMarks,
        negativeMarks: block.negativeMarks,
        instructions: block.instructions,
        difficulty: block.difficulty,
        pageFrom: block.pageFrom,
        pageTo: block.pageTo,
      })),
    };

    try {
      const created = await createAssessment(payload);
      clearDraft();
      setCreatedAssessment(created || { title: payload.title });
    } catch (err) {
      showModal("error", "Error", err.message || "Failed to create assessment");
    } finally {
      setIsProcessing(false);
    }
  };

  const handleCreateAnother = () => {
    setCreatedAssessment(null);
    resetForm();
  };

  return (
    <div className={page}>
      <AmbientBackground />

      <MainLandmark className={pageInnerNarrow}>
        <PageHeader
          eyebrow="Instructor Portal"
          title="Create New Assessment"
          description="Start from a template or build a custom assessment with live blueprint metrics"
        >
          <Button
            type="button"
            variant="secondary"
            onClick={() => router.push("/instructor/assessments")}
          >
            <FiArrowLeft className="text-base" aria-hidden="true" />
            Back to Assessments
          </Button>
        </PageHeader>

        <AssessmentFormSections
          {...sectionProps}
          isProcessing={isProcessing}
          onCancel={() => router.push("/instructor/assessments")}
          onSubmit={handleSubmit}
          topSlot={
            <AssessmentTemplatesBar
              activePreset={activePreset}
              asksFirst={hasWrittenBlocks(sectionProps.questionBlocks)}
              draftRestored={draftRestored}
              onApplyPreset={applyPreset}
              onResetForm={resetForm}
              disabled={isProcessing}
            />
          }
          titlePlaceholder="e.g., Data Structures Midterm Examination"
          submitIcon={<FiZap className="text-lg" aria-hidden="true" />}
          submitLabel="Create Assessment"
          submittingLabel="Creating Assessment..."
        />
      </MainLandmark>

      {/* Error Notice Modal */}
      <NoticeModal modal={modal} onClose={closeModal} />

      {/* Actionable Post-Creation Modal */}
      <Modal
        isOpen={Boolean(createdAssessment)}
        onClose={() => router.push("/instructor/assessments")}
        type="success"
        title="Assessment Created!"
        message={
          createdAssessment?.title
            ? `"${createdAssessment.title}" is saved and ready. Choose what you would like to do next.`
            : "Your new assessment is saved and ready. Choose what you would like to do next."
        }
        actions={
          <div className="flex flex-wrap items-center justify-end gap-2 w-full">
            <Button
              type="button"
              variant="secondary"
              onClick={handleCreateAnother}
              size="sm"
            >
              <FiPlusCircle aria-hidden="true" />
              Create Another
            </Button>
            <Button
              type="button"
              variant="secondary"
              onClick={() => router.push("/instructor/assessments")}
              size="sm"
            >
              <FiList aria-hidden="true" />
              All Assessments
            </Button>
            {createdAssessment?.id && (
              <>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => router.push(`/instructor/assessments/${createdAssessment.id}/enroll`)}
                  size="sm"
                >
                  <FiUsers aria-hidden="true" />
                  Enroll Students
                </Button>
                <Button
                  type="button"
                  variant="primary"
                  onClick={() => router.push(`/instructor/assessments/${createdAssessment.id}/preview`)}
                  size="sm"
                >
                  <FiEye aria-hidden="true" />
                  Preview Questions
                </Button>
              </>
            )}
          </div>
        }
      />
    </div>
  );
}
