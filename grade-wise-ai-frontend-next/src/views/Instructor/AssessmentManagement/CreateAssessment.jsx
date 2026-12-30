"use client";

import { page, pageInnerNarrow } from "@/lib/ui.js";
import { useState } from "react";
import { useRouter } from "next/navigation";
import useAssessmentStore from "@/features/assessments/store.js";
import { Button, Modal } from "@/components/ui/index.js";
import { createAssessmentSchema } from "@/schemas/assessmentSchemas.js";
import { FiArrowLeft, FiZap, FiEye, FiUsers, FiPlusCircle, FiList } from "react-icons/fi";
import AmbientBackground from "@/components/layout/AmbientBackground.jsx";
import MainLandmark from "@/components/layout/MainLandmark.jsx";
import useModal from "@/hooks/useModal.js";
import useAssessmentForm from "./hooks/useAssessmentForm.js";
import AssessmentTemplatesBar from "./components/AssessmentTemplatesBar.jsx";
import AssessmentBlueprintSummary from "./components/AssessmentBlueprintSummary.jsx";
import AssessmentMetadataCard from "./components/AssessmentMetadataCard.jsx";
import QuestionBlockList from "./components/QuestionBlockList.jsx";
import AssessmentExternalLinks from "./components/AssessmentExternalLinks.jsx";

export default function CreateAssessment() {
  const router = useRouter();
  const { createAssessment } = useAssessmentStore();
  const { modal, showModal, closeModal } = useModal();
  const [isProcessing, setIsProcessing] = useState(false);
  const [createdAssessment, setCreatedAssessment] = useState(null);

  const {
    formData,
    linkEntries,
    handleInputChange,
    handleFieldBlur,
    togglePromptDirective,
    handleLinkChange,
    addExternalLink,
    removeExternalLink,
    questionBlocks,
    handleBlockChange,
    handleBlockBlur,
    addQuestionBlock,
    duplicateQuestionBlock,
    moveQuestionBlock,
    removeQuestionBlock,
    activePreset,
    applyPreset,
    draftRestored,
    clearDraft,
    resetForm,
    getSanitizedBlocks,
    visibleErrors,
    hasSubmitted,
    validateForSubmit,
  } = useAssessmentForm(null, { enableDraft: true });

  const handleSubmit = async (e) => {
    e.preventDefault();

    const builderCheck = validateForSubmit();
    if (!builderCheck.valid) return;

    const sanitizedBlocks = getSanitizedBlocks();
    const cleanLinks = formData.externalLinks.map((l) => l.trim()).filter(Boolean);

    const validationResult = createAssessmentSchema.safeParse({
      title: formData.title.trim(),
      prompt: formData.prompt.trim(),
      language: "en",
      maxAttempts: Number(formData.maxAttempts) || 1,
      externalLinks: cleanLinks,
      questionBlocks: sanitizedBlocks,
    });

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
      title: formData.title.trim(),
      prompt: formData.prompt.trim(),
      language: "en",
      maxAttempts: Number(formData.maxAttempts) || 1,
      externalLinks: cleanLinks,
      questionBlocks: sanitizedBlocks.map((block) => ({
        questionType: block.questionType,
        questionCount: block.questionCount,
        durationPerQuestion: block.durationPerQuestion,
        ...(block.questionType === "multiple_choice" ? { numOptions: block.numOptions } : {}),
        leftCount: block.questionType === "matching" ? block.leftCount : undefined,
        rightCount: block.questionType === "matching" ? block.rightCount : undefined,
        positiveMarks: block.positiveMarks,
        negativeMarks: block.negativeMarks,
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
        {/* Header Section */}
        <div className="mb-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-widest mb-2">
              Instructor Portal
            </p>
            <h1 className="text-3xl sm:text-4xl font-bold text-foreground tracking-tight mb-2 text-balance">
              Create New Assessment
            </h1>
            <p className="text-muted-foreground leading-relaxed text-pretty">
              Start from a template or build a custom assessment with live blueprint metrics
            </p>
          </div>
          <Button
            type="button"
            variant="secondary"
            onClick={() => router.push("/instructor/assessments")}
            className="self-start sm:self-auto inline-flex items-center gap-2 min-h-11"
          >
            <FiArrowLeft className="text-base" aria-hidden="true" />
            Back to Assessments
          </Button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="space-y-6">
          {/* Quick-Start Templates & Draft Banner */}
          <AssessmentTemplatesBar
            activePreset={activePreset}
            draftRestored={draftRestored}
            onApplyPreset={applyPreset}
            onResetForm={resetForm}
            disabled={isProcessing}
          />

          {/* Live Blueprint Summary & Error Summary */}
          <AssessmentBlueprintSummary
            formData={formData}
            questionBlocks={questionBlocks}
            errors={visibleErrors}
            hasSubmitted={hasSubmitted}
          />

          {/* Assessment Metadata Card */}
          <AssessmentMetadataCard
            title={formData.title}
            maxAttempts={formData.maxAttempts}
            prompt={formData.prompt}
            errors={visibleErrors}
            onChange={handleInputChange}
            onBlur={handleFieldBlur}
            onToggleDirective={togglePromptDirective}
            disabled={isProcessing}
            titlePlaceholder="e.g., Data Structures Midterm Examination"
          />

          {/* Resource Links */}
          <AssessmentExternalLinks
            externalLinks={formData.externalLinks}
            linkEntries={linkEntries}
            errors={visibleErrors}
            onLinkChange={handleLinkChange}
            onAddLink={addExternalLink}
            onRemoveLink={removeExternalLink}
            onBlur={handleFieldBlur}
            disabled={isProcessing}
          />

          {/* Question Blocks */}
          <QuestionBlockList
            questionBlocks={questionBlocks}
            errors={visibleErrors}
            onChange={handleBlockChange}
            onBlur={handleBlockBlur}
            onAddBlock={addQuestionBlock}
            onDuplicateBlock={duplicateQuestionBlock}
            onMoveBlock={moveQuestionBlock}
            onRemoveBlock={removeQuestionBlock}
            disabled={isProcessing}
          />

          {/* Action Footer */}
          <div className="flex flex-col sm:flex-row items-center justify-end gap-4 pt-4">
            <Button
              type="button"
              variant="secondary"
              onClick={() => router.push("/instructor/assessments")}
              disabled={isProcessing}
              className="w-full sm:w-auto min-h-11"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              disabled={isProcessing}
              className="w-full sm:w-auto min-h-11 px-8 py-3 rounded-xl flex items-center justify-center gap-2 font-bold shadow-lg shadow-indigo-500/20"
            >
              <FiZap className="text-lg" aria-hidden="true" />
              {isProcessing ? "Creating Assessment..." : "Create Assessment"}
            </Button>
          </div>
        </form>
      </MainLandmark>

      {/* Error Notice Modal */}
      <Modal
        isOpen={modal.isOpen}
        onClose={closeModal}
        type={modal.type}
        title={modal.title}
        message={modal.message}
      />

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
              className="min-h-11 inline-flex items-center gap-1.5 text-xs font-semibold"
            >
              <FiPlusCircle aria-hidden="true" />
              Create Another
            </Button>
            <Button
              type="button"
              variant="secondary"
              onClick={() => router.push("/instructor/assessments")}
              className="min-h-11 inline-flex items-center gap-1.5 text-xs font-semibold"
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
                  className="min-h-11 inline-flex items-center gap-1.5 text-xs font-semibold"
                >
                  <FiUsers aria-hidden="true" />
                  Enroll Students
                </Button>
                <Button
                  type="button"
                  variant="primary"
                  onClick={() => router.push(`/instructor/assessments/${createdAssessment.id}/preview`)}
                  className="min-h-11 inline-flex items-center gap-1.5 text-xs font-semibold"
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
