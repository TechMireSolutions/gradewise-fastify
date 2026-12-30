"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { cn } from "@/lib/cn.js";
import { focusRing } from "@/lib/ui.js";
import Modal from "@/components/ui/Modal.jsx";
import LoadingSpinner from "@/components/ui/LoadingSpinner.jsx";
import { Button, StatusBadge } from "@/components/ui";
import {
  FaFilePdf,
  FaTimes,
  FaGlobe,
  FaArrowLeft,
  FaDownload,
  FaEdit,
  FaListUl,
} from "react-icons/fa";
import PaperFormFields from "./PaperFormFields.jsx";
import FormattingOptions from "./FormattingOptions.jsx";
import PaperQuestionsEditor from "./PaperQuestionsEditor.jsx";
import PaperLanguageStep from "./PaperLanguageStep.jsx";
import PaperIssueAlertModal from "./PaperIssueAlertModal.jsx";
import LanguageFlag from "@/components/ui/LanguageFlag.jsx";
import { LANGUAGE_OPTIONS } from "@/utils/translations.js";
import { formatQuestionType } from "@/utils/questionResult.js";
import { INITIAL_NOTIFY, INITIAL_ISSUE, sanitizeTimeValue } from "./paperModalHelpers.js";
import usePhysicalPaperModal from "./hooks/usePhysicalPaperModal.js";

export { sanitizeTimeValue };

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
            <div className="sticky top-0 bg-gradient-to-r from-indigo-600 via-purple-600 to-indigo-600 dark:from-indigo-950 dark:via-purple-950 dark:to-indigo-950 text-white px-5 sm:px-6 py-4 sm:py-5 rounded-t-2xl sm:rounded-t-3xl flex justify-between items-center shadow-lg z-10 border-b border-indigo-500/20 dark:border-indigo-800/40">
              <div className="flex items-center gap-3 min-w-0">
                <div className="bg-white/20 dark:bg-white/10 backdrop-blur-sm p-2 sm:p-3 rounded-xl shrink-0">
                  {step === "language" ? (
                    <FaGlobe className="text-2xl sm:text-3xl text-indigo-100 dark:text-indigo-300" aria-hidden="true" />
                  ) : step === "edit-questions" ? (
                    <FaEdit className="text-2xl sm:text-3xl text-indigo-100 dark:text-indigo-300" aria-hidden="true" />
                  ) : (
                    <FaFilePdf className="text-2xl sm:text-3xl text-indigo-100 dark:text-indigo-300" aria-hidden="true" />
                  )}
                </div>
                <div className="min-w-0">
                  <Dialog.Title className="text-xl sm:text-2xl font-bold text-white text-balance">
                    {step === "edit-questions" ? "Customize Exam Questions" : t("modalTitle")}
                  </Dialog.Title>
                  <Dialog.Description className="text-indigo-100 dark:text-indigo-200 text-xs sm:text-sm truncate max-w-xs sm:max-w-md">
                    {step === "language"
                      ? t("modalSubtitle")
                      : step === "edit-questions"
                      ? `Adjust questions & choices for ${selectedLanguage.toUpperCase()} paper`
                      : assessmentTitle}
                  </Dialog.Description>
                </div>
              </div>
              <Dialog.Close asChild>
                <button
                  type="button"
                  aria-label="Close modal"
                  className="flex min-h-11 min-w-11 shrink-0 items-center justify-center text-white/80 hover:text-white hover:bg-white/10 rounded-full p-2 transition duration-200 active:scale-90 motion-reduce:active:scale-100 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                >
                  <FaTimes className="w-5 h-5 sm:w-6 sm:h-6" aria-hidden="true" />
                </button>
              </Dialog.Close>
            </div>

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
                  <div className="bg-card/80 p-4 rounded-2xl border border-border space-y-3 shadow-sm">
                    <div className="flex items-center justify-between gap-4 flex-wrap">
                      <div className="flex items-center gap-3.5">
                        <div className="w-11 h-11 rounded-xl bg-surface-elevated border border-border flex items-center justify-center shadow-xs shrink-0">
                          <LanguageFlag language={selectedLanguage} size="md" />
                        </div>
                        <div>
                          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                            {t("selectLanguage")}
                          </p>
                          <div className="flex items-center gap-2">
                            <p className="text-base sm:text-lg font-bold text-foreground">
                              {LANGUAGE_OPTIONS.find((l) => l.value === selectedLanguage)?.name ||
                                selectedLanguage}
                            </p>
                            {selectedLanguage !== "all" && (
                              <span className="text-sm font-semibold text-secondary-foreground">
                                ({LANGUAGE_OPTIONS.find((l) => l.value === selectedLanguage)?.nativeName})
                              </span>
                            )}
                            <span className="text-xs text-teal-700 dark:text-teal-300 font-semibold bg-teal-500/15 border border-teal-500/25 px-2 py-0.5 rounded-full">
                              Selected
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={handleOpenEditMode}
                          disabled={loadingQuestions || loading}
                          className={cn(
                            "inline-flex min-h-11 items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border border-indigo-500/30 bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300 transition cursor-pointer shadow-xs active:scale-95",
                            focusRing
                          )}
                        >
                          {loadingQuestions ? (
                            <LoadingSpinner size="xs" color="blue" />
                          ) : (
                            <FaEdit className="text-xs" aria-hidden="true" />
                          )}
                          <span>
                            {customQuestions?.length
                              ? `Custom Questions (${customQuestions.length})`
                              : "Customize Questions"}
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setStep("language")}
                          className={cn(
                            "inline-flex min-h-11 items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border border-border bg-btn-secondary hover:bg-surface-elevated hover:border-accent/40 text-secondary-foreground hover:text-foreground transition cursor-pointer shadow-xs active:scale-95",
                            focusRing
                          )}
                        >
                          <FaArrowLeft className={cn("text-xs", isRTL && "rotate-180")} aria-hidden="true" />
                          <span>{t("back")}</span>
                        </button>
                      </div>
                    </div>

                    {targetAssessment?.question_blocks?.length > 0 && (
                      <div className="flex items-center gap-2 flex-wrap pt-2 border-t border-border/60">
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                          <FaListUl className="text-indigo-600 dark:text-indigo-400" />
                          {t("paperStructure")}:
                        </span>
                        {targetAssessment.question_blocks.map((block, idx) => {
                          const qType = formatQuestionType(block.question_type || block.questionType);
                          const qCount = block.question_count || block.questionCount || 0;
                          return (
                            <StatusBadge key={block.id ?? idx} variant="info">
                              {qType}: {qCount}
                            </StatusBadge>
                          );
                        })}
                      </div>
                    )}
                  </div>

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

                  <div className="border-t border-border flex flex-col sm:flex-row items-center justify-between gap-3 sm:gap-4 pt-4 mt-6">
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={handleClose}
                      disabled={loading}
                      className={cn("font-bold w-full sm:w-auto min-h-[44px]", focusRing)}
                    >
                      {t("cancel")}
                    </Button>

                    <div className="flex flex-col sm:flex-row items-center gap-3 w-full sm:w-auto">
                      <Button
                        type="button"
                        variant="secondary"
                        onClick={handleOpenEditMode}
                        disabled={loadingQuestions || loading}
                        className={cn(
                          "font-bold w-full sm:w-auto text-sm min-h-[44px] flex items-center justify-center gap-2 border-indigo-500/30 text-indigo-700 dark:text-indigo-300",
                          focusRing
                        )}
                      >
                        {loadingQuestions ? (
                          <LoadingSpinner size="xs" color="blue" />
                        ) : (
                          <FaEdit className="text-sm" />
                        )}
                        <span>
                          {customQuestions?.length
                            ? `Review / Edit (${customQuestions.length})`
                            : "Edit Questions First"}
                        </span>
                      </Button>

                      <Button
                        type="button"
                        variant="success"
                        onClick={() => handleSubmit()}
                        disabled={loading}
                        className={cn(
                          "font-bold w-full sm:w-auto text-sm sm:text-base min-h-[44px] shadow-lg shadow-emerald-500/20",
                          focusRing
                        )}
                      >
                        {loading ? (
                          <>
                            <LoadingSpinner size="sm" color="white" type="dots" />
                            <span>{t("generating")}</span>
                          </>
                        ) : (
                          <>
                            <FaDownload className="text-lg sm:text-xl" />
                            <span>{t("generateDownload")}</span>
                          </>
                        )}
                      </Button>
                    </div>
                  </div>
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
