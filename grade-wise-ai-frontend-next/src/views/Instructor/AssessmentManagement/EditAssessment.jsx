"use client";

import { cn } from "@/lib/cn.js";
import { card, page, pageInnerNarrow } from "@/lib/ui.js";
import { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import useAssessmentStore from "@/features/assessments/store.js";
import { Button, LoadingSpinner, Modal } from "@/components/ui/index.js";
import { validateAssessmentForm } from "@/schemas/editAssessmentSchemas.js";
import {
  FaArrowLeft,
  FaExclamationTriangle,
  FaSave,
  FaCopy,
} from "react-icons/fa";
import AmbientBackground from "@/components/layout/AmbientBackground.jsx";
import MainLandmark from "@/components/layout/MainLandmark.jsx";
import useModal from "@/hooks/useModal.js";
import useAssessmentForm from "./hooks/useAssessmentForm.js";
import AssessmentBlueprintSummary from "./components/AssessmentBlueprintSummary.jsx";
import AssessmentMetadataCard from "./components/AssessmentMetadataCard.jsx";
import QuestionBlockList from "./components/QuestionBlockList.jsx";
import AssessmentExternalLinks from "./components/AssessmentExternalLinks.jsx";

export default function EditAssessment() {
  const params = useParams();
  const rawId = params?.id || params?.assessmentId;
  const id = Array.isArray(rawId) ? rawId[0] : rawId;
  const router = useRouter();
  const {
    currentAssessment,
    loading,
    error,
    getAssessmentById,
    updateAssessment,
    cloneAssessment,
  } = useAssessmentStore();

  const { modal, showModal, closeModal } = useModal();
  const [isCloning, setIsCloning] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);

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
    hydrateFromAssessment,
    getSanitizedBlocks,
    visibleErrors,
    hasSubmitted,
    validateForSubmit,
  } = useAssessmentForm();

  useEffect(() => {
    if (id) {
      getAssessmentById(id);
    }
  }, [id, getAssessmentById]);

  useEffect(() => {
    if (currentAssessment && currentAssessment.id === Number(id)) {
      hydrateFromAssessment(currentAssessment);
    }
  }, [currentAssessment, id, hydrateFromAssessment]);

  const handleClone = async () => {
    if (!id || isCloning) return;
    setIsCloning(true);
    try {
      const cloned = await cloneAssessment(id);
      if (cloned?.id) {
        showModal(
          "success",
          "Success",
          "Assessment cloned successfully. Redirecting to new draft..."
        );
        setTimeout(() => {
          router.push(`/instructor/assessments/${cloned.id}/edit`);
        }, 1000);
      }
    } catch (err) {
      showModal("error", "Cloning Failed", err.message || "Failed to clone assessment.");
    } finally {
      setIsCloning(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    const builderCheck = validateForSubmit();
    if (!builderCheck.valid) return;

    const sanitizedBlocks = getSanitizedBlocks();
    const cleanLinks = (formData.externalLinks || []).map((l) => l.trim()).filter(Boolean);

    // Map to edit validation schema expectations
    const validationBlocks = sanitizedBlocks.map((b) => ({
      question_type: b.questionType,
      question_count: b.questionCount,
      duration_per_question: b.durationPerQuestion,
      num_options: b.questionType === "multiple_choice" ? b.numOptions : null,
      positive_marks: b.positiveMarks,
      negative_marks: b.negativeMarks,
    }));

    const validation = validateAssessmentForm({
      title: formData.title.trim(),
      prompt: formData.prompt.trim(),
      externalLinks: cleanLinks,
      max_attempts: Number(formData.maxAttempts) || 1,
      questionBlocks: validationBlocks,
    });

    if (!validation.success) {
      showModal("error", "Validation Error", validation.error);
      return;
    }

    setIsProcessing(true);

    const assessmentData = {
      title: formData.title.trim(),
      prompt: formData.prompt !== undefined ? formData.prompt.trim() : "",
      language: "en",
      maxAttempts: Number(formData.maxAttempts) || 1,
      externalLinks: cleanLinks,
      questionBlocks: sanitizedBlocks.map((b) => ({
        questionType: b.questionType,
        questionCount: b.questionCount,
        durationPerQuestion: b.durationPerQuestion,
        numOptions: b.questionType === "multiple_choice" ? b.numOptions : 4,
        leftCount: b.questionType === "matching" ? (Number(b.leftCount) || 3) : 3,
        rightCount: b.questionType === "matching" ? (Number(b.rightCount) || 4) : 4,
        positiveMarks: b.positiveMarks,
        negativeMarks: b.negativeMarks,
      })),
    };

    try {
      await updateAssessment(parseInt(id, 10), assessmentData);
      showModal("success", "Success!", "Assessment updated successfully!");
      setTimeout(() => router.push("/instructor/assessments"), 1500);
    } catch (err) {
      showModal("error", "Error", err.message || "Update failed");
    } finally {
      setIsProcessing(false);
    }
  };

  if (loading || !currentAssessment || currentAssessment.id !== Number(id)) {
    return (
      <div className={cn(page, "flex flex-col justify-center items-center")}>
        <AmbientBackground />
        <div className="relative flex flex-col items-center justify-center py-32 gap-4">
          <div className="p-4 rounded-full bg-indigo-500/10 border border-indigo-500/20">
            <LoadingSpinner size="lg" type="spinner" color="blue" />
          </div>
          <p className="text-muted-foreground text-sm">Loading assessment details...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className={page}>
        <AmbientBackground />
        <div className="relative max-w-2xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
          <div className={cn(card, "shadow-2xl p-8 text-center")}>
            <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-red-500/20 to-rose-500/20 border border-red-500/30 flex items-center justify-center mb-6 mx-auto">
              <FaExclamationTriangle className="text-red-700 dark:text-red-400 text-3xl" aria-hidden="true" />
            </div>
            <h1 className="text-3xl font-bold text-foreground mb-4">Error</h1>
            <p className="text-muted-foreground mb-8">{error}</p>
            <Button
              variant="primary"
              onClick={() => router.push("/instructor/assessments")}
              className="inline-flex items-center gap-2 min-h-11"
            >
              <FaArrowLeft aria-hidden="true" />
              Back to Assessments
            </Button>
          </div>
        </div>
        <Modal
          isOpen={modal.isOpen}
          onClose={closeModal}
          type={modal.type}
          title={modal.title}
          message={modal.message}
        />
      </div>
    );
  }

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
              Edit Assessment
            </h1>
            <p className="text-muted-foreground leading-relaxed text-pretty">
              Update assessment parameters, reorder or duplicate question blocks, or adjust resource links
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 self-start sm:self-auto">
            <Button
              type="button"
              variant="secondary"
              onClick={handleClone}
              disabled={isCloning}
              className="inline-flex items-center gap-2 min-h-11"
            >
              <FaCopy aria-hidden="true" />
              <span>{isCloning ? "Cloning..." : "Clone Assessment"}</span>
            </Button>
            <Button
              type="button"
              variant="secondary"
              onClick={() => router.push("/instructor/assessments")}
              className="inline-flex items-center gap-2 min-h-11"
            >
              <FaArrowLeft aria-hidden="true" />
              <span>Back</span>
            </Button>
          </div>
        </div>

        <form onSubmit={handleSubmit} noValidate className="space-y-6">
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
            titlePlaceholder="e.g., Computer Systems Final Exam"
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
              <FaSave aria-hidden="true" />
              {isProcessing ? "Updating Assessment..." : "Save Changes"}
            </Button>
          </div>
        </form>
      </MainLandmark>

      <Modal
        isOpen={modal.isOpen}
        onClose={closeModal}
        type={modal.type}
        title={modal.title}
        message={modal.message}
      />
    </div>
  );
}
