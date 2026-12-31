"use client";

import { page, pageInnerNarrow } from "@/lib/ui.js";
import { useState, useEffect, useCallback } from "react";
import toast from "react-hot-toast";
import { useParams, useRouter } from "next/navigation";
import useAssessmentStore from "@/features/assessments/store.js";
import { Button, ErrorState, PageLoader, NoticeModal } from "@/components/ui/index.js";
import { assessmentSchema } from "@/schemas/assessmentSchemas.js";
import {
  FaArrowLeft,
  FaSave,
  FaCopy,
} from "react-icons/fa";
import AmbientBackground from "@/components/layout/AmbientBackground.jsx";
import MainLandmark from "@/components/layout/MainLandmark.jsx";
import UnsavedChangesModal from "@/components/assessments/UnsavedChangesModal.jsx";
import useUnsavedChanges from "@/hooks/useUnsavedChanges.js";
import { getErrorMessage } from "@/utils/getErrorMessage.js";
import useModal from "@/hooks/useModal.js";
import useAssessmentForm from "./hooks/useAssessmentForm.js";
import AssessmentFormSections from "./components/AssessmentFormSections.jsx";
import PageHeader from "@/components/layout/PageHeader.jsx";
import useCloneAssessment from "./hooks/useCloneAssessment.js";

export default function EditAssessment() {
  const params = useParams();
  const rawId = params?.id || params?.assessmentId;
  const id = Array.isArray(rawId) ? rawId[0] : rawId;
  const router = useRouter();
  const {
    currentAssessment,
    getAssessmentById,
    updateAssessment,
  } = useAssessmentStore();

  const { modal, showModal, closeModal } = useModal();
  const [isProcessing, setIsProcessing] = useState(false);
  // Kept here because the store's own flags also change while saving or cloning.
  const [isFetching, setIsFetching] = useState(true);
  const [error, setError] = useState(null);

  const { hydrateFromAssessment, isDirty, getSubmission, validateForSubmit, sectionProps } = useAssessmentForm();
  const { cloningId, handleClone } = useCloneAssessment({ showModal, openClone: true });
  const changes = useUnsavedChanges(isDirty && !isProcessing);
  const goToList = () => changes.guard(() => router.push("/instructor/assessments"));
  const isLoaded = Boolean(currentAssessment) && currentAssessment.id === Number(id);

  const loadAssessment = useCallback(async () => {
    setIsFetching(true);
    setError(null);
    try {
      await getAssessmentById(id);
    } catch (err) {
      setError(getErrorMessage(err, "The assessment could not be loaded."));
    } finally {
      setIsFetching(false);
    }
  }, [id, getAssessmentById]);

  useEffect(() => {
    if (id) loadAssessment();
  }, [id, loadAssessment]);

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
      toast.success("Assessment updated.");
      router.push("/instructor/assessments");
    } catch (err) {
      showModal("error", "Error", err.message || "Update failed");
    } finally {
      setIsProcessing(false);
    }
  };

  if (isFetching) {
    return <PageLoader message="Loading assessment details..." />;
  }

  if (error || !isLoaded) {
    return (
      <div className={page}>
        <AmbientBackground />
        <MainLandmark className={pageInnerNarrow}>
          <PageHeader eyebrow="Instructor Portal" title="Edit Assessment">
            <Button type="button" variant="secondary" onClick={() => router.push("/instructor/assessments")}>
              <FaArrowLeft aria-hidden="true" />
              Back to Assessments
            </Button>
          </PageHeader>
          <ErrorState title="Could not load this assessment" message={error ?? undefined} onRetry={loadAssessment} />
        </MainLandmark>
      </div>
    );
  }

  return (
    <div className={page}>
      <AmbientBackground />

      <MainLandmark className={pageInnerNarrow}>
        <PageHeader
          eyebrow="Instructor Portal"
          title="Edit Assessment"
          description="Change the title, instructions, links and question blocks."
        >
          <Button
            type="button"
            variant="secondary"
            onClick={() => changes.guard(() => handleClone(id))}
            disabled={Boolean(cloningId)}
          >
            <FaCopy aria-hidden="true" />
            <span>{cloningId ? "Cloning..." : "Clone Assessment"}</span>
          </Button>
          <Button
            type="button"
            variant="secondary"
            onClick={goToList}
          >
            <FaArrowLeft aria-hidden="true" />
            <span>Back</span>
          </Button>
        </PageHeader>

        <AssessmentFormSections
          {...sectionProps}
          isProcessing={isProcessing}
          onCancel={goToList}
          onSubmit={handleSubmit}
          titlePlaceholder="e.g., Computer Systems Final Exam"
          submitIcon={<FaSave aria-hidden="true" />}
          submitLabel="Save Changes"
          submittingLabel="Updating Assessment..."
        />
      </MainLandmark>

      <UnsavedChangesModal changes={changes} />
      <NoticeModal modal={modal} onClose={closeModal} />
    </div>
  );
}
