"use client";

import { cn } from "@/lib/cn.js";
import { focusRing } from "@/lib/ui.js";
import { FaFileAlt, FaPencilAlt, FaClipboardCheck, FaCheck } from "react-icons/fa";

export default function StepPurpose({
  selectedPurpose,
  onSelectPurpose,
  totalPdfKeys,
  totalTextKeys,
  totalGradingKeys,
  purposeLabel,
}) {
  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <span className="text-xs font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-400">
          Step 1 of 4
        </span>
        <h3 className="text-xl font-bold text-foreground mt-1 text-balance">
          Choose API Purpose
        </h3>
        <p className="text-sm text-muted-foreground mt-1 text-pretty">
          Select the primary educational workload where this LLM will be utilized in GradeWise AI.
        </p>
      </div>

      <div role="radiogroup" aria-label="API Purpose Selection" className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {/* PDF Reading Card */}
        <button
          type="button"
          role="radio"
          aria-checked={selectedPurpose === "pdf"}
          onClick={() => onSelectPurpose("pdf")}
          className={cn(
            "p-5 rounded-xl border text-start transition duration-200 cursor-pointer flex flex-col justify-between min-h-[170px] relative group",
            selectedPurpose === "pdf"
              ? "bg-gradient-to-br from-indigo-500/15 to-violet-500/15 border-indigo-500 shadow-md ring-2 ring-indigo-500/30"
              : "bg-surface-elevated hover:bg-btn-secondary border-border hover:border-border/80",
            focusRing
          )}
        >
          <div className="flex items-start justify-between gap-3">
            <span
              className={cn(
                "p-3 rounded-xl flex items-center justify-center transition",
                selectedPurpose === "pdf"
                  ? "bg-indigo-600 text-white shadow-md shadow-indigo-500/25"
                  : "bg-btn-secondary text-muted-foreground group-hover:text-foreground"
              )}
            >
              <FaFileAlt className="w-5 h-5" />
            </span>
            <span className="text-xs font-semibold px-2.5 py-0.5 rounded-xl bg-btn-secondary border border-border text-muted-foreground whitespace-nowrap">
              {totalPdfKeys} keys stored
            </span>
          </div>

          <div className="mt-4">
            <div className="flex items-center gap-2">
              <h4 className="text-base font-bold text-foreground">PDF Reading &amp; OCR</h4>
              {selectedPurpose === "pdf" && (
                <FaCheck className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
              )}
            </div>
            <p className="text-xs text-muted-foreground mt-1 leading-relaxed text-pretty">
              Extracts course syllabi, textbook passages, lecture notes, tables, and exam references into structured context.
            </p>
          </div>
        </button>

        {/* Text Generation Card */}
        <button
          type="button"
          role="radio"
          aria-checked={selectedPurpose === "text"}
          onClick={() => onSelectPurpose("text")}
          className={cn(
            "p-5 rounded-xl border text-start transition duration-200 cursor-pointer flex flex-col justify-between min-h-[170px] relative group",
            selectedPurpose === "text"
              ? "bg-gradient-to-br from-indigo-500/15 to-violet-500/15 border-indigo-500 shadow-md ring-2 ring-indigo-500/30"
              : "bg-surface-elevated hover:bg-btn-secondary border-border hover:border-border/80",
            focusRing
          )}
        >
          <div className="flex items-start justify-between gap-3">
            <span
              className={cn(
                "p-3 rounded-xl flex items-center justify-center transition",
                selectedPurpose === "text"
                  ? "bg-indigo-600 text-white shadow-md shadow-indigo-500/25"
                  : "bg-btn-secondary text-muted-foreground group-hover:text-foreground"
              )}
            >
              <FaPencilAlt className="w-5 h-5" />
            </span>
            <span className="text-xs font-semibold px-2.5 py-0.5 rounded-xl bg-btn-secondary border border-border text-muted-foreground whitespace-nowrap">
              {totalTextKeys} keys stored
            </span>
          </div>

          <div className="mt-4">
            <div className="flex items-center gap-2">
              <h4 className="text-base font-bold text-foreground">Text Generation &amp; Evaluation</h4>
              {selectedPurpose === "text" && (
                <FaCheck className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
              )}
            </div>
            <p className="text-xs text-muted-foreground mt-1 leading-relaxed text-pretty">
              Generates timed exams (MCQ, Short, Matching) and produces XAI justifications.
            </p>
          </div>
        </button>

        {/* Grading Card */}
        <button
          type="button"
          role="radio"
          aria-checked={selectedPurpose === "grading"}
          onClick={() => onSelectPurpose("grading")}
          className={cn(
            "p-5 rounded-xl border text-start transition duration-200 cursor-pointer flex flex-col justify-between min-h-[170px] relative group",
            selectedPurpose === "grading"
              ? "bg-gradient-to-br from-indigo-500/15 to-violet-500/15 border-indigo-500 shadow-md ring-2 ring-indigo-500/30"
              : "bg-surface-elevated hover:bg-btn-secondary border-border hover:border-border/80",
            focusRing
          )}
        >
          <div className="flex items-start justify-between gap-3">
            <span
              className={cn(
                "p-3 rounded-xl flex items-center justify-center transition",
                selectedPurpose === "grading"
                  ? "bg-indigo-600 text-white shadow-md shadow-indigo-500/25"
                  : "bg-btn-secondary text-muted-foreground group-hover:text-foreground"
              )}
            >
              <FaClipboardCheck className="w-5 h-5" />
            </span>
            <span className="text-xs font-semibold px-2.5 py-0.5 rounded-xl bg-btn-secondary border border-border text-muted-foreground whitespace-nowrap">
              {totalGradingKeys} keys stored
            </span>
          </div>

          <div className="mt-4">
            <div className="flex items-center gap-2">
              <h4 className="text-base font-bold text-foreground">Grading &amp; Rubrics</h4>
              {selectedPurpose === "grading" && (
                <FaCheck className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
              )}
            </div>
            <p className="text-xs text-muted-foreground mt-1 leading-relaxed text-pretty">
              Scores open-ended answers against frozen rubrics in one compact batch. Falls back to the text pool when unconfigured.
            </p>
          </div>
        </button>
      </div>

      <div className="p-4 rounded-xl bg-input border border-border text-xs text-muted-foreground flex items-center gap-2">
        <span className="w-2 h-2 rounded-full bg-indigo-500 animate-pulse flex-shrink-0" />
        <span>
          Currently selected: <strong className="text-foreground">{purposeLabel}</strong>. Each pool operates with independent key rotation.
        </span>
      </div>
    </div>
  );
}
