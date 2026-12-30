import { cn } from "@/lib/cn.js";
import { focusRing } from "@/lib/ui.js";
import LoadingSpinner from "@/components/ui/LoadingSpinner.jsx";
import EmptyState from "@/components/ui/EmptyState.jsx";
import QuestionCard from "./QuestionCard.jsx";
import { FiAlertCircle, FiList } from "react-icons/fi";
import { LANGUAGE_OPTIONS } from "@/utils/translations.js";
import LanguageFlag from "@/components/ui/LanguageFlag.jsx";

function SampleQuestionsTab({ questions, questionError, loading, selectedLanguage, onLanguageChange }) {
  return (
    <div className="animate-fade-in">
      <div className="mb-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold text-foreground tracking-tight">
              Sample Questions
            </h2>
            <p className={cn("text-muted-foreground", "text-sm", "mt-1")}>What students will see during the assessment</p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Question language">
            {LANGUAGE_OPTIONS.map((lang) => (
              <button
                key={lang.value}
                type="button"
                aria-pressed={selectedLanguage === lang.value}
                onClick={() => onLanguageChange?.(lang.value)}
                className={cn(
                  "inline-flex min-h-11 items-center gap-2 px-3 py-1.5 rounded-xl font-medium text-xs transition duration-200 active:scale-95 cursor-pointer",
                  focusRing,
                  selectedLanguage === lang.value
                    ? "bg-gradient-to-r from-indigo-500 to-violet-600 text-white shadow-md shadow-indigo-500/25"
                    : "bg-btn-secondary border border-border text-secondary-foreground hover:text-foreground hover:bg-surface-elevated"
                )}
              >
                <LanguageFlag language={lang.value} size="sm" />
                <span>{lang.name || lang.label.replace(/^\S+\s/, "")}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {questionError ? (
        <div className="bg-red-500/10 border border-red-500/20 rounded-2xl p-6 text-center shadow-2xl">
          <div className="flex justify-center mb-3">
            <div className="p-2.5 rounded-xl bg-gradient-to-br from-red-500 to-rose-600 shadow-lg shadow-red-500/25">
              <FiAlertCircle className="text-white text-lg" />
            </div>
          </div>
          <p className="text-red-700 dark:text-red-400 font-semibold mb-1">
            Failed to generate preview questions
          </p>
          <p className={cn("text-sm", "text-muted-foreground")}>{questionError}</p>
        </div>
      ) : loading ? (
        <div className="flex flex-col items-center justify-center py-32 gap-4">
          <div className="p-4 rounded-full bg-indigo-500/10 border border-indigo-500/20">
            <LoadingSpinner size="lg" type="dots" color="blue" />
          </div>
          <p className={cn("text-muted-foreground", "text-sm")}>Generating real sample questions from AI...</p>
        </div>
      ) : questions && questions.length > 0 ? (
        <div className="space-y-4 sm:space-y-6">
          {questions.map((question, index) => (
            <QuestionCard key={index} question={question} index={index} selectedLanguage={selectedLanguage} />
          ))}
        </div>
      ) : (
        <div className="py-12">
          <EmptyState
            icon={FiList}
            title="No questions yet"
            description="Sample questions will appear here once the AI generates them for preview."
          />
        </div>
      )}
    </div>
  );
}

export default SampleQuestionsTab;
