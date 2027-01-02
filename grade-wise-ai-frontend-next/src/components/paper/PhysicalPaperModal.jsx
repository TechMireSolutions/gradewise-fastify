"use client";

import { useEffect, useRef, useState } from "react";
import { FaFolderOpen } from "react-icons/fa";
import * as Dialog from "@radix-ui/react-dialog";
import { Button } from "@/components/ui";
import Modal from "@/components/ui/Modal.jsx";
import useAreaAboveKeyboard from "@/hooks/useAreaAboveKeyboard.js";
import useReturnFocus from "@/hooks/useReturnFocus.js";
import { cn } from "@/lib/cn.js";
import { isQuranicLanguage, isRTLLanguage } from "@/utils/translations.js";
import FormattingOptions from "./FormattingOptions.jsx";
import PaperFormFields from "./PaperFormFields.jsx";
import PaperFormFooter from "./PaperFormFooter.jsx";
import PaperIssueAlertModal from "./PaperIssueAlertModal.jsx";
import PaperLanguageStep from "./PaperLanguageStep.jsx";
import PaperModalHeader from "./PaperModalHeader.jsx";
import PaperPreviewStep from "./PaperPreviewStep.jsx";
import PaperQuestionsEditor from "./PaperQuestionsEditor.jsx";
import PaperSaveBar from "./PaperSaveBar.jsx";
import PaperSummaryCard from "./PaperSummaryCard.jsx";
import SavedPapersStep from "./SavedPapersStep.jsx";
import { hasOtherTotal } from "./paperSettings.js";
import usePaperSteps from "./hooks/usePaperSteps.js";

/** Prints an assessment on paper, and keeps the papers made. Mount it to open it. */
export default function PhysicalPaperModal({ onClose, assessmentId, assessmentTitle, assessment }) {
  const steps = usePaperSteps({ assessmentId, assessmentTitle, assessment });
  const { step, setStep, language, paper, source, saving, savedPapers, request, t } = steps;
  const isRTL = isRTLLanguage(language);
  const hasIssue = Boolean(source.error);
  const [isAskingToClose, setIsAskingToClose] = useState(false);
  const contentRef = useRef(null);
  const returnFocus = useReturnFocus(true);
  const areaAboveKeyboard = useAreaAboveKeyboard();

  useEffect(() => {
    if (contentRef.current) contentRef.current.scrollTop = 0;
  }, [step]);

  const keepOpenBehindIssue = (event) => {
    if (hasIssue || isAskingToClose) event.preventDefault();
  };

  const close = async () => {
    if (!saving.hasChanges || (await saving.saveNow())) onClose();
    else setIsAskingToClose(true);
  };

  const content = {
    papers: () => <SavedPapersStep saved={savedPapers} onStartNew={steps.startNewPaper} t={t} />,
    language: () => (
      <>
        {steps.canShowPapers && (
          <Button type="button" variant="secondary" size="sm" onClick={steps.showPapers}>
            <FaFolderOpen aria-hidden="true" />
            {t("savedPapers")}
          </Button>
        )}
        <PaperLanguageStep selectedLanguage={language} onSelectLanguage={steps.chooseLanguage} t={t} />
      </>
    ),
    form: () => (
      <>
        <PaperSummaryCard
          selectedLanguage={language}
          blocks={steps.assessment?.question_blocks}
          isRTL={isRTL}
          t={t}
          onChangeLanguage={() => setStep("language")}
        />
        <fieldset disabled={saving.isLocked} className="min-w-0 space-y-6">
          <PaperFormFields paper={paper} t={t} />
          <FormattingOptions paper={paper} t={t} />
        </fieldset>
        <PaperFormFooter
          loading={source.loading}
          t={t}
          onCancel={close}
          onEditQuestions={steps.openQuestions}
          onPreview={steps.openPreview}
        />
      </>
    ),
    questions: () => (
      <PaperQuestionsEditor
        assessmentId={assessmentId}
        questions={source.questions}
        passages={source.passages}
        isLocked={saving.isLocked}
        totalMarks={paper.facts.totalMarks}
        onChange={source.setQuestions}
        onPassageChange={source.changePassage}
        language={language}
        showProblems={steps.showProblems}
        isRTL={isRTL}
        onBack={() => setStep("form")}
        onPreview={steps.openPreview}
        t={t}
      />
    ),
    preview: () => (
      <PaperPreviewStep
        assessmentId={assessmentId}
        request={request}
        warnings={[
          source.warning,
          request.questions.some((question) => !question.correctAnswer) && t("missingAnswers"),
          hasOtherTotal(paper.settings, paper.facts) &&
            t("marksDiffer").replace("{total}", paper.facts.totalMarks),
        ].filter(Boolean)}
        isRTL={isRTL}
        onDownloaded={saving.markDownloaded}
        onBack={() => setStep("form")}
        onEditQuestions={() => setStep("questions")}
        t={t}
      />
    ),
  };

  return (
    <>
      <PaperIssueAlertModal
        message={source.error}
        onClose={source.dismissError}
        onRetry={steps.retry}
        onWriteMyself={steps.writeQuestions}
        t={t}
      />

      <Modal
        isOpen={isAskingToClose}
        onClose={() => setIsAskingToClose(false)}
        type="warning"
        title={t("closeUnsavedTitle")}
        message={t("closeUnsavedText")}
        confirmText={t("closeAnyway")}
        cancelText={t("keepEditing")}
        closeLabel={t("close")}
        zIndex="z-[120]"
        onConfirm={onClose}
      />

      <Dialog.Root
        open
        onOpenChange={(open) => {
          if (!open && !hasIssue && !isAskingToClose) close();
        }}
      >
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-[100] bg-black/80" />
          <Dialog.Content
            ref={contentRef}
            style={areaAboveKeyboard}
            onCloseAutoFocus={returnFocus}
            lang={language === "all" ? undefined : language}
            dir={isRTL ? "rtl" : "ltr"}
            onInteractOutside={keepOpenBehindIssue}
            onEscapeKeyDown={keepOpenBehindIssue}
            className={cn(
              "fixed left-1/2 top-1/2 z-[100] -translate-x-1/2 -translate-y-1/2",
              "bg-background border border-border rounded-xl sm:rounded-xl w-[calc(100%-1.5rem)] sm:w-[calc(100%-2rem)] max-w-4xl max-h-[92dvh] overflow-y-auto overscroll-contain transition duration-300 text-start focus-visible:outline-hidden",
              isQuranicLanguage(language) && "font-quran"
            )}
          >
            <PaperModalHeader step={step} assessmentTitle={assessmentTitle} t={t} />
            <div className="p-4 sm:p-6 space-y-6">
              {source.questions && step !== "papers" && (
                <PaperSaveBar saving={saving} onLoadLatest={() => savedPapers.open(saving.paperId)} t={t} />
              )}
              {content[step]()}
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  );
}
