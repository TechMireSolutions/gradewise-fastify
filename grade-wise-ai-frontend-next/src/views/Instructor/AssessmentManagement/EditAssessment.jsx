"use client";

import { cn } from "@/lib/cn.js";
import { page, pageInnerNarrow, statusTone } from "@/lib/ui.js";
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
  FaInfoCircle,
} from "react-icons/fa";
import MainLandmark from "@/components/layout/MainLandmark.jsx";
import UnsavedChangesModal from "@/components/assessments/UnsavedChangesModal.jsx";
import useUnsavedChanges from "@/hooks/useUnsavedChanges.js";
import { getErrorMessage } from "@/utils/getErrorMessage.js";
import useModal from "@/hooks/useModal.js";
import useAssessmentForm from "./hooks/useAssessmentForm.js";
import { useMarkingChoices } from "@/hooks/useMarkingSets.js";
import { getMarkingSetErrors } from "./utils/markingSets.js";
import { fromAssessment, toAssignedSubmission } from "./utils/assessmentFormData.js";
import AssessmentFormSections from "./components/AssessmentFormSections.jsx";
import EditConflictModal from "./components/EditConflictModal.jsx";
import SaveTemplateButton from "./components/SaveTemplateButton.jsx";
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

  /** Someone else saved this assessment after it was opened here. */
  const [hasConflict, setHasConflict] = useState(false);

  const form = useAssessmentForm();
  const { loadSaved } = form;
  const { cloningId, handleClone } = useCloneAssessment({ showModal, openClone: true });
  const changes = useUnsavedChanges(form.isDirty && !isProcessing);
  const goToList = () => changes.guard(() => router.push("/instructor/assessments"));
  const isLoaded = Boolean(currentAssessment) && currentAssessment.id === Number(id);
  const markingChoices = useMarkingChoices(isLoaded ? currentAssessment.institute_id : null);
  const extraErrors = getMarkingSetErrors(form.values.questionBlocks, markingChoices);
  /** A subject of an institute's exam: this teacher writes only the questions. */
  const isAssigned = isLoaded && currentAssessment.can_manage === false;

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
      loadSaved(fromAssessment(currentAssessment));
    }
  }, [currentAssessment, isLoaded, loadSaved]);

  /** Saves over whatever is there now when `replaceNewer` is set. */
  const save = async ({ replaceNewer = false } = {}) => {
    if (!form.validateForSubmit(extraErrors)) return;

    // The form has no language field, so keep the one the assessment already has.
    const submission = {
      ...form.getSubmission(),
      language: currentAssessment.language ?? "en",
      ...(!replaceNewer && { revision: currentAssessment.revision }),
    };
    const validation = assessmentSchema.safeParse(submission);
    if (!validation.success) {
      showModal("error", "Validation Error", validation.error.issues[0].message);
      return;
    }

    setIsProcessing(true);

    try {
      await updateAssessment(parseInt(id, 10), isAssigned ? toAssignedSubmission(submission) : submission);
      toast.success("Assessment updated.");
      router.push("/instructor/assessments");
    } catch (err) {
      if (err.response?.status === 409) setHasConflict(true);
      else showModal("error", "Error", getErrorMessage(err, "The changes could not be saved."));
    } finally {
      setIsProcessing(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    save();
  };

  if (isFetching) {
    return <PageLoader message="Loading assessment details..." />;
  }

  const isReadOnly = isLoaded && currentAssessment.can_edit === false;
  if (error || !isLoaded || isReadOnly) {
    return (
      <div className={page}>
        <MainLandmark className={pageInnerNarrow}>
          <PageHeader eyebrow="Instructor Portal" title="Edit Assessment">
            <Button type="button" variant="secondary" onClick={() => router.push("/instructor/assessments")}>
              <FaArrowLeft aria-hidden="true" />
              Back to Assessments
            </Button>
          </PageHeader>
          {isReadOnly ? (
            <ErrorState
              title="You cannot change this assessment"
              message="The institute's owner lets admins see teachers' assessments, but not change them."
            />
          ) : (
            <ErrorState title="Could not load this assessment" message={error ?? undefined} onRetry={loadAssessment} />
          )}
        </MainLandmark>
      </div>
    );
  }

  return (
    <div className={page}>
      <MainLandmark className={pageInnerNarrow}>
        <PageHeader
          eyebrow="Instructor Portal"
          title="Edit Assessment"
          description={isAssigned ? "Write the instructions, links and question blocks." : "Change the title, instructions, links and question blocks."}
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

        {isAssigned && (
          <p className={cn("mb-6 flex items-start gap-2.5 rounded-lg border px-4 py-3 text-sm text-pretty", statusTone.info)}>
            <FaInfoCircle className="mt-0.5 shrink-0" aria-hidden="true" />
            <span>
              This is your subject in <bdi className="font-medium">{currentAssessment.exam_title}</bdi>. You write the questions. The
              institute sets the title, attempts, times and students.
            </span>
          </p>
        )}
        {currentAssessment.institute_name && !isAssigned && (
          <p className="mb-6 text-sm text-muted-foreground">
            For <bdi className="font-medium text-foreground">{currentAssessment.institute_name}</bdi>. An assessment stays where it
            was created.
          </p>
        )}
        {currentAssessment.is_executed && (
          <p className={cn("mb-6 flex items-start gap-2.5 rounded-lg border px-4 py-3 text-sm text-pretty", statusTone.info)}>
            <FaInfoCircle className="mt-0.5 shrink-0" aria-hidden="true" />
            Students have already taken this exam. Your changes apply only to attempts that start after you save. Finished
            attempts and their results stay as they are.
          </p>
        )}

        <AssessmentFormSections
          {...form.sectionProps}
          errors={form.getVisibleErrors(extraErrors)}
          isProcessing={isProcessing}
          isAssigned={isAssigned}
          onCancel={goToList}
          onSubmit={handleSubmit}
          institute={
            currentAssessment.institute_id
              ? { name: currentAssessment.institute_name, endsAtClose: currentAssessment.ends_at_close }
              : null
          }
          markingChoices={markingChoices}
          extraAction={<SaveTemplateButton form={form} disabled={isProcessing} />}
          titlePlaceholder="e.g., Computer Systems Final Exam"
          submitIcon={<FaSave aria-hidden="true" />}
          submitLabel="Save Changes"
          submittingLabel="Updating Assessment..."
        />
      </MainLandmark>

      <UnsavedChangesModal changes={changes} />
      <NoticeModal modal={modal} onClose={closeModal} />
      <EditConflictModal
        isOpen={hasConflict}
        onClose={() => setHasConflict(false)}
        onLoadLatest={() => {
          setHasConflict(false);
          loadAssessment();
        }}
        onReplace={() => {
          setHasConflict(false);
          save({ replaceNewer: true });
        }}
      />
    </div>
  );
}
