"use client";

import { cn } from "@/lib/cn.js";
import { card, page, pageInnerNarrow } from "@/lib/ui.js";
import { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import useAssessmentStore from "@/features/assessments/store.js";
import { Button, PageLoader, Modal } from "@/components/ui/index.js";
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
import AssessmentFormSections from "./components/AssessmentFormSections.jsx";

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
    return <PageLoader message="Loading assessment details..." />;
  }

  if (error) {
    return (
      <div className={page}>
        <AmbientBackground />
        <MainLandmark className="relative max-w-2xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
          <div className={cn(card, "shadow-2xl p-5 sm:p-8 text-center")}>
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

        <AssessmentFormSections
          formData={formData}
          linkEntries={linkEntries}
          questionBlocks={questionBlocks}
          errors={visibleErrors}
          hasSubmitted={hasSubmitted}
          isProcessing={isProcessing}
          onInputChange={handleInputChange}
          onFieldBlur={handleFieldBlur}
          onToggleDirective={togglePromptDirective}
          onLinkChange={handleLinkChange}
          onAddLink={addExternalLink}
          onRemoveLink={removeExternalLink}
          onBlockChange={handleBlockChange}
          onBlockBlur={handleBlockBlur}
          onAddBlock={addQuestionBlock}
          onDuplicateBlock={duplicateQuestionBlock}
          onMoveBlock={moveQuestionBlock}
          onRemoveBlock={removeQuestionBlock}
          onCancel={() => router.push("/instructor/assessments")}
          onSubmit={handleSubmit}
          titlePlaceholder="e.g., Computer Systems Final Exam"
          submitIcon={<FaSave aria-hidden="true" />}
          submitLabel="Save Changes"
          submittingLabel="Updating Assessment..."
        />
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
