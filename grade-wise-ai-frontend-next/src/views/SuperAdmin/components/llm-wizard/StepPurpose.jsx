"use client";

import { moveFocusWithArrows } from "@/utils/arrowKeys.js";
import { cn } from "@/lib/cn.js";
import { focusRing } from "@/lib/ui.js";
import { FaFileAlt, FaPencilAlt, FaClipboardCheck, FaCheck } from "react-icons/fa";

const PURPOSE_CARDS = [
  {
    purpose: "pdf",
    title: "PDF Reading & OCR",
    description:
      "Extracts course syllabi, textbook passages, lecture notes, tables, and exam references into structured context.",
    icon: FaFileAlt,
  },
  {
    purpose: "text",
    title: "Text Generation & Evaluation",
    description: "Generates timed exams (MCQ, Short, Matching) and produces XAI justifications.",
    icon: FaPencilAlt,
  },
  {
    purpose: "grading",
    title: "Grading & Rubrics",
    description:
      "Scores open-ended answers against frozen rubrics in one compact batch. Falls back to the text pool when unconfigured.",
    icon: FaClipboardCheck,
  },
];

export default function StepPurpose({
  selectedPurpose,
  onSelectPurpose,
  totalPdfKeys,
  totalTextKeys,
  totalGradingKeys,
  purposeLabel,
}) {
  const keyCounts = { pdf: totalPdfKeys, text: totalTextKeys, grading: totalGradingKeys };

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

      <div role="radiogroup" onKeyDown={(event) => moveFocusWithArrows(event, "radio", { activate: true })} aria-label="API Purpose Selection" className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {PURPOSE_CARDS.map(({ purpose, title, description, icon: Icon }) => {
          const isSelected = selectedPurpose === purpose;
          const keyCount = keyCounts[purpose];
          return (
            <button
              key={purpose}
              type="button"
              role="radio"
              aria-checked={isSelected}
              onClick={() => onSelectPurpose(purpose)}
              className={cn(
                "p-5 rounded-xl border text-start transition duration-200 cursor-pointer flex flex-col justify-between min-h-[170px] relative group",
                isSelected
                  ? "bg-gradient-to-br from-indigo-500/15 to-violet-500/15 border-indigo-500 shadow-md ring-2 ring-indigo-500/30"
                  : "bg-surface-elevated hover:bg-btn-secondary border-border hover:border-border/80",
                focusRing
              )}
            >
              <div className="flex items-start justify-between gap-3">
                <span
                  className={cn(
                    "p-3 rounded-xl flex items-center justify-center transition",
                    isSelected
                      ? "bg-indigo-600 text-white shadow-md shadow-indigo-500/25"
                      : "bg-btn-secondary text-muted-foreground group-hover:text-foreground"
                  )}
                >
                  <Icon className="w-5 h-5" aria-hidden="true" />
                </span>
                <span className="text-xs font-semibold px-2.5 py-0.5 rounded-xl bg-btn-secondary border border-border text-muted-foreground whitespace-nowrap">
                  {keyCount} keys stored
                </span>
              </div>

              <div className="mt-4">
                <div className="flex items-center gap-2">
                  <h4 className="text-base font-bold text-foreground">{title}</h4>
                  {isSelected && (
                    <FaCheck className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                  )}
                </div>
                <p className="text-xs text-muted-foreground mt-1 leading-relaxed text-pretty">
                  {description}
                </p>
              </div>
            </button>
          );
        })}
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
