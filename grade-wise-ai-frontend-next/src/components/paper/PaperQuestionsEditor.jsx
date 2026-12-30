"use client";

import { cn } from "@/lib/cn.js";
import { btn, focusRing } from "@/lib/ui.js";
import { FaPlus, FaArrowLeft, FaDownload, FaFileAlt } from "react-icons/fa";
import LoadingSpinner from "@/components/ui/LoadingSpinner.jsx";
import PaperQuestionCard from "./PaperQuestionCard.jsx";
import usePaperQuestions from "./hooks/usePaperQuestions.js";

export default function PaperQuestionsEditor({
  questions = [],
  onChangeQuestions,
  onSaveAndDownload,
  onCancel,
  loading = false,
  language = "en",
  assessmentTitle = "",
}) {
  const editor = usePaperQuestions({ questions, onChangeQuestions, onSaveAndDownload, language });
  const { questionList } = editor;

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Editor Header */}
      <div className="bg-card/90 p-4 sm:p-5 rounded-2xl border border-border flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-sm">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border border-indigo-500/25">
              <FaFileAlt className="text-xs" /> Question Paper Editor
            </span>
            <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Language: <strong className="text-foreground uppercase">{language}</strong>
            </span>
            {assessmentTitle ? (
              <span className="text-xs font-medium text-muted-foreground truncate max-w-[220px]">
                • {assessmentTitle}
              </span>
            ) : null}
          </div>
          <h3 className="text-xl font-bold text-foreground mt-1.5">
            Customize & Fix Exam Questions
          </h3>
          <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
            Add, edit, or adjust questions and options before generating the physical PDF.
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0 self-end sm:self-center">
          <div className="text-end">
            <p className="text-xs text-muted-foreground">Total Questions</p>
            <p className="text-lg font-extrabold text-foreground">{questionList.length}</p>
          </div>
          <div className="h-8 w-px bg-border/80" />
          <div className="text-end">
            <p className="text-xs text-muted-foreground">Total Marks</p>
            <p className="text-lg font-extrabold text-teal-700 dark:text-teal-400">
              {editor.totalMarks}
            </p>
          </div>
        </div>
      </div>

      {/* Questions List */}
      <div className="space-y-4 max-h-[55vh] overflow-y-auto overscroll-contain pe-1">
        {questionList.map((question, index) => (
          <PaperQuestionCard
            key={index}
            question={question}
            index={index}
            language={language}
            editor={editor}
          />
        ))}
      </div>

      {/* Add New Question Button */}
      <button
        type="button"
        onClick={editor.addQuestion}
        className={cn(
          "w-full min-h-11 py-3 rounded-2xl border-2 border-dashed border-border hover:border-accent/60 bg-card/40 hover:bg-accent/5 flex items-center justify-center gap-2 text-sm font-bold text-secondary-foreground hover:text-foreground transition cursor-pointer active:scale-98",
          focusRing
        )}
      >
        <FaPlus className="w-3.5 h-3.5 text-accent" />
        <span>Add Another Question</span>
      </button>

      {/* Action Footer */}
      <div className="border-t border-border flex flex-col sm:flex-row items-center justify-between gap-3 pt-4">
        <button
          type="button"
          onClick={onCancel}
          disabled={loading}
          className={cn(btn.secondary, "font-bold w-full sm:w-auto")}
        >
          <FaArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Paper Settings</span>
        </button>

        <button
          type="button"
          onClick={editor.submit}
          disabled={loading}
          className={cn(btn.success, "font-bold w-full sm:w-auto text-sm sm:text-base py-3 sm:py-3.5 shadow-lg shadow-emerald-500/20")}
        >
          {loading ? (
            <>
              <LoadingSpinner size="sm" color="white" type="dots" />
              <span>Generating Paper...</span>
            </>
          ) : (
            <>
              <FaDownload className="text-base" />
              <span>Apply Changes & Download PDF</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
}
