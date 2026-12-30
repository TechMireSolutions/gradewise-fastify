import * as Dialog from "@radix-ui/react-dialog";
import { FaEdit, FaFilePdf, FaGlobe, FaTimes } from "react-icons/fa";

const STEP_ICONS = { language: FaGlobe, "edit-questions": FaEdit };

/** The paper dialog's title bar. */
export default function PaperModalHeader({ step, selectedLanguage, assessmentTitle, t }) {
  const Icon = STEP_ICONS[step] ?? FaFilePdf;

  return (
    <div className="sticky top-0 bg-gradient-to-r from-indigo-600 via-purple-600 to-indigo-600 dark:from-indigo-950 dark:via-purple-950 dark:to-indigo-950 text-white px-5 sm:px-6 py-4 sm:py-5 rounded-t-2xl sm:rounded-t-3xl flex justify-between items-center shadow-lg z-10 border-b border-indigo-500/20 dark:border-indigo-800/40">
      <div className="flex items-center gap-3 min-w-0">
        <div className="bg-white/20 dark:bg-white/10 backdrop-blur-sm p-2 sm:p-3 rounded-xl shrink-0">
          <Icon className="text-2xl sm:text-3xl text-indigo-100 dark:text-indigo-300" aria-hidden="true" />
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
  );
}
