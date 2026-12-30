"use client";

import { cn } from "@/lib/cn.js";
import { card, page, pageInnerNarrow } from "@/lib/ui.js";
import { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import useAssessmentStore from "@/features/assessments/store.js";
import { Button, PageLoader, NoticeModal } from "@/components/ui/index.js";
import { assessmentSchema } from "@/schemas/assessmentSchemas.js";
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
import AssessmentPageHeader from "./components/AssessmentPageHeader.jsx";
import useCloneAssessment from "./hooks/useCloneAssessment.js";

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
  } = useAssessmentStore();

  const { modal, showModal, closeModal } = useModal();
  const [isProcessing, setIsProcessing] = useState(false);

  const { hydrateFromAssessment, getSubmission, validateForSubmit, sectionProps } = useAssessmentForm();
  const { cloningId, handleClone } = useCloneAssessment({ showModal, openClone: true });
  const isLoaded = Boolean(currentAssessment) && currentAssessment.id === Number(id);

  useEffect(() => {
    if (id) {
      // The store keeps the message, which the error screen below shows.
      getAssessmentById(id).catch(() => {});
    }
  }, [id, getAssessmentById]);

  useEffect(() => {
    if (isLoaded) {
      hydrateFromAssessment(currentAssessment);
    }
  }, [currentAssessment, isLoaded, hydrateFromAssessment]);

  const handleSubmit = async (e) => {
    e.preventDefault();

    const builderCheck = validateForSubmit();
    if (!builderCheck.valid) return;

    // The form has no language field, so keep the one the assessment already has.
    const submission = { ...getSubmission(), language: currentAssessment.language ?? "en" };
    const validation = assessmentSchema.safeParse(submission);
    if (!validation.success) {
      showModal(
        "error",
        "Validation Error",
        validation.error.issues?.[0]?.message || "Invalid assessment form data."
      );
      return;
    }

    setIsProcessing(true);

    try {
      await updateAssessment(parseInt(id, 10), submission);
      showModal("success", "Success!", "Assessment updated successfully!");
      setTimeout(() => router.push("/instructor/assessments"), 1500);
    } catch (err) {
      showModal("error", "Error", err.message || "Update failed");
    } finally {
      setIsProcessing(false);
    }
  };

  if (loading || (!isLoaded && !error)) {
    return <PageLoader message="Loading assessment details..." />;
  }

  if (!isLoaded) {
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
      </div>
    );
  }

  return (
    <div className={page}>
      <AmbientBackground />

      <MainLandmark className={pageInnerNarrow}>
        <AssessmentPageHeader
          title="Edit Assessment"
          description="Update assessment parameters, reorder or duplicate question blocks, or adjust resource links"
        >
            <Button
              type="button"
              variant="secondary"
              onClick={() => handleClone(id)}
              disabled={Boolean(cloningId)}
              className="inline-flex items-center gap-2 min-h-11"
            >
              <FaCopy aria-hidden="true" />
              <span>{cloningId ? "Cloning..." : "Clone Assessment"}</span>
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
        </AssessmentPageHeader>

        <AssessmentFormSections
          {...sectionProps}
          isProcessing={isProcessing}
          onCancel={() => router.push("/instructor/assessments")}
          onSubmit={handleSubmit}
          titlePlaceholder="e.g., Computer Systems Final Exam"
          submitIcon={<FaSave aria-hidden="true" />}
          submitLabel="Save Changes"
          submittingLabel="Updating Assessment..."
        />
      </MainLandmark>

      <NoticeModal modal={modal} onClose={closeModal} />
    </div>
  );
}
