"use client";

import { page, pageInnerNarrow } from "@/lib/ui.js";
import { useState } from "react";
import { useRouter } from "next/navigation";
import useAssessmentStore from "@/features/assessments/store.js";
import { Button } from "@/components/ui/index.js";
import { assessmentSchema } from "@/schemas/assessmentSchemas.js";
import { FiArrowLeft, FiRotateCcw, FiZap } from "react-icons/fi";
import MainLandmark from "@/components/layout/MainLandmark.jsx";
import useModal from "@/hooks/useModal.js";
import { getErrorMessage } from "@/utils/getErrorMessage.js";
import useAssessmentAudience from "./hooks/useAssessmentAudience.js";
import useAssessmentDraft from "./hooks/useAssessmentDraft.js";
import useAssessmentForm from "./hooks/useAssessmentForm.js";
import { useMarkingChoices } from "@/hooks/useMarkingSets.js";
import { hasNothingToRead } from "./utils/linkChecks.js";
import { getMarkingSetErrors } from "./utils/markingSets.js";
import { createEmptyValues, isWorthKeeping } from "./utils/assessmentFormData.js";
import AssessmentAudienceField from "./components/AssessmentAudienceField.jsx";
import AssessmentCreatedModal from "./components/AssessmentCreatedModal.jsx";
import SaveTemplateButton from "./components/SaveTemplateButton.jsx";
import DraftStatus from "./components/DraftStatus.jsx";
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

  const form = useAssessmentForm();
  const audience = useAssessmentAudience(form.values.formState.audience);
  const markingChoices = useMarkingChoices(audience.institute?.id);
  const draft = useAssessmentDraft({ values: form.values, onRestore: form.loadValues });
  const extraErrors = { ...audience.errors, ...getMarkingSetErrors(form.values.questionBlocks, markingChoices) };
  const errors = form.getVisibleErrors(extraErrors);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.validateForSubmit(extraErrors)) return;

    const submission = form.getSubmission();
    const validation = assessmentSchema.safeParse(submission);
    if (!validation.success) {
      showModal("error", "Validation Error", validation.error.issues[0].message);
      return;
    }

    if (!audience.isSettled) {
      showModal("error", "One moment", "Your institutes are still loading. Please try again in a few seconds.");
      return;
    }

    setIsProcessing(true);
    try {
      const created = await createAssessment({ ...submission, ...(audience.institute && { instituteId: audience.institute.id }) });
      form.undo.dismiss();
      await draft.finish();
      setCreatedAssessment({
        title: submission.title,
        ...created,
        canStart: !hasNothingToRead(submission, form.values.questionBlocks, form.sectionProps.linkChecks),
      });
    } catch (err) {
      showModal("error", "Error", getErrorMessage(err, "The assessment could not be created."));
    } finally {
      setIsProcessing(false);
    }
  };

  const handleCreateAnother = () => {
    setCreatedAssessment(null);
    form.loadValues(createEmptyValues());
    draft.startNew();
  };

  return (
    <div className={page}>
      <MainLandmark className={pageInnerNarrow}>
        <PageHeader
          eyebrow="Instructor Portal"
          title="Create New Assessment"
          description="Name it, say what to ask about, and choose the questions"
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
          {...form.sectionProps}
          errors={errors}
          isProcessing={isProcessing}
          onSubmit={handleSubmit}
          institute={audience.institute}
          markingChoices={markingChoices}
          audienceField={<AssessmentAudienceField audience={audience} error={errors.audience} onChange={form.sectionProps.onInputChange} disabled={isProcessing} />}
          templates={<AssessmentTemplatesBar activeId={form.values.appliedTemplate?.id} onApply={form.applyTemplate} disabled={isProcessing} />}
          extraAction={
            <>
              <SaveTemplateButton form={form} disabled={isProcessing} />
              {isWorthKeeping(form.values) && (
                <Button type="button" variant="secondary" onClick={form.resetForm} disabled={isProcessing} className="w-full sm:w-auto">
                  <FiRotateCcw aria-hidden="true" />
                  Clear form
                </Button>
              )}
            </>
          }
          status={<DraftStatus draft={draft} />}
          titlePlaceholder="e.g., Data Structures Midterm Examination"
          submitIcon={<FiZap className="text-lg" aria-hidden="true" />}
          submitLabel="Create Assessment"
          submittingLabel="Creating Assessment..."
        />
      </MainLandmark>

      <NoticeModal modal={modal} onClose={closeModal} />
      <AssessmentCreatedModal assessment={createdAssessment} onCreateAnother={handleCreateAnother} />
    </div>
  );
}
