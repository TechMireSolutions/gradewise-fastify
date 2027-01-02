import * as Dialog from "@radix-ui/react-dialog";
import { FaEdit, FaEye, FaFilePdf, FaFolderOpen, FaGlobe, FaTimes } from "react-icons/fa";

const STEP_ICONS = { papers: FaFolderOpen, language: FaGlobe, questions: FaEdit, preview: FaEye };

const STEP_TITLES = { papers: "savedPapers", questions: "editQuestions", preview: "previewPaper" };
const STEP_DESCRIPTIONS = { language: "modalSubtitle", questions: "editorDesc" };

/** The paper dialog's title bar. */
export default function PaperModalHeader({ step, assessmentTitle, t }) {
  const Icon = STEP_ICONS[step] ?? FaFilePdf;

  return (
    <div className="sticky top-0 bg-card text-foreground px-5 sm:px-6 py-4 sm:py-5 rounded-t-xl flex justify-between items-center z-10 border-b border-border">
      <div className="flex items-center gap-3 min-w-0">
        <Icon className="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
        <div className="min-w-0">
          <Dialog.Title className="text-xl sm:text-2xl font-semibold text-foreground text-balance">
            {t(STEP_TITLES[step] ?? "modalTitle")}
          </Dialog.Title>
          <Dialog.Description className="text-muted-foreground text-sm truncate max-w-xs sm:max-w-md">
            {STEP_DESCRIPTIONS[step] ? t(STEP_DESCRIPTIONS[step]) : assessmentTitle}
          </Dialog.Description>
        </div>
      </div>
      <Dialog.Close asChild>
        <button
          type="button"
          aria-label={t("close")}
          className="flex min-h-11 min-w-11 shrink-0 items-center justify-center text-muted-foreground hover:text-foreground hover:bg-btn-secondary rounded-lg p-2 transition duration-200 active:scale-90 motion-reduce:active:scale-100 cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-primary"
        >
          <FaTimes className="w-5 h-5 sm:w-6 sm:h-6" aria-hidden="true" />
        </button>
      </Dialog.Close>
    </div>
  );
}
