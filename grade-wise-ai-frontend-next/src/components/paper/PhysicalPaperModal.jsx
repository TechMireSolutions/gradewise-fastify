"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { cn } from "@/lib/cn.js";
import Modal from "@/components/ui/Modal.jsx";
import FormattingOptions from "./FormattingOptions.jsx";
import PaperFormFields from "./PaperFormFields.jsx";
import PaperFormFooter from "./PaperFormFooter.jsx";
import PaperIssueAlertModal from "./PaperIssueAlertModal.jsx";
import PaperLanguageStep from "./PaperLanguageStep.jsx";
import PaperModalHeader from "./PaperModalHeader.jsx";
import PaperQuestionsEditor from "./PaperQuestionsEditor.jsx";
import PaperSummaryCard from "./PaperSummaryCard.jsx";
import { INITIAL_NOTIFY, INITIAL_ISSUE } from "./paperModalHelpers.js";
import usePhysicalPaperModal from "./hooks/usePhysicalPaperModal.js";

const PhysicalPaperModal = ({
  isOpen,
  onClose,
  assessmentId,
  assessmentTitle,
  assessment,
}) => {
  const {
    step,
    setStep,
    selectedLanguage,
    form,
    loading,
    notify,
    setNotify,
    issueAlert,
    setIssueAlert,
    customQuestions,
    setCustomQuestions,
    loadingQuestions,
    targetAssessment,
    calculatedTotalMarks,
    calculatedDurationStr,
    t,
    isRTL,
    isQuranic,
    handleLanguageSelect,
    handleChange,
    handleSetField,
    handleOpenEditMode,
    handleSubmit,
    handleClose,
  } = usePhysicalPaperModal({
    isOpen,
    onClose,
    assessmentId,
    assessmentTitle,
    assessment,
  });

  if (!isOpen) return null;

  const questionProps = {
    customCount: customQuestions?.length ?? 0,
    loading,
    loadingQuestions,
    t,
    onEditQuestions: handleOpenEditMode,
  };

  return (
    <>
      <Modal
        isOpen={notify.isOpen}
        onClose={() => setNotify(INITIAL_NOTIFY)}
        type={notify.type}
        title={notify.title}
        zIndex="z-[110]"
      >
        {notify.message}
      </Modal>

      <PaperIssueAlertModal
        issueAlert={issueAlert}
        onClose={() => setIssueAlert(INITIAL_ISSUE)}
        onEnterEditMode={handleOpenEditMode}
      />

      <Dialog.Root
        open={isOpen}
        onOpenChange={(open) => {
          if (!open && !notify.isOpen && !issueAlert.isOpen) handleClose();
        }}
      >
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-[100] bg-black/80 backdrop-blur-sm" />
          <Dialog.Content
            dir={isRTL ? "rtl" : "ltr"}
            onInteractOutside={(e) => {
              if (notify.isOpen || issueAlert.isOpen) e.preventDefault();
            }}
            onEscapeKeyDown={(e) => {
              if (notify.isOpen || issueAlert.isOpen) e.preventDefault();
            }}
            className={cn(
              "fixed left-1/2 top-1/2 z-[100] -translate-x-1/2 -translate-y-1/2",
              "bg-card border border-border rounded-2xl sm:rounded-3xl shadow-2xl w-[calc(100%-1.5rem)] sm:w-[calc(100%-2rem)] max-w-4xl max-h-[92dvh] overflow-y-auto overscroll-contain transition duration-300 text-start focus-visible:outline-none",
              isQuranic && "font-quran"
            )}
          >
            <PaperModalHeader
              step={step}
              selectedLanguage={selectedLanguage}
              assessmentTitle={assessmentTitle}
              t={t}
            />

            <div className="p-4 sm:p-6 space-y-6">
              {step === "language" ? (
                <PaperLanguageStep
                  selectedLanguage={selectedLanguage}
                  onSelectLanguage={handleLanguageSelect}
                  t={t}
                />
              ) : step === "edit-questions" ? (
                <PaperQuestionsEditor
                  questions={customQuestions || []}
                  onChangeQuestions={(updated) => setCustomQuestions(updated)}
                  onSaveAndDownload={(sanitizedQuestions) => {
                    setCustomQuestions(sanitizedQuestions);
                    handleSubmit(sanitizedQuestions);
                  }}
                  onCancel={() => setStep("form")}
                  loading={loading}
                  language={selectedLanguage}
                  assessmentTitle={assessmentTitle}
                />
              ) : (
                <>
                  <PaperSummaryCard
                    {...questionProps}
                    selectedLanguage={selectedLanguage}
                    blocks={targetAssessment?.question_blocks}
                    isRTL={isRTL}
                    onChangeLanguage={() => setStep("language")}
                  />

                  <PaperFormFields
                    form={form}
                    onChange={handleChange}
                    onSetField={handleSetField}
                    calculatedMarks={calculatedTotalMarks}
                    calculatedDuration={calculatedDurationStr}
                    language={selectedLanguage}
                  />

                  <FormattingOptions
                    form={form}
                    onChange={handleChange}
                    onSetField={handleSetField}
                    language={selectedLanguage}
                  />

                  <PaperFormFooter
                    {...questionProps}
                    onCancel={handleClose}
                    onGenerate={() => handleSubmit()}
                  />
                </>
              )}
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  );
};

export default PhysicalPaperModal;
