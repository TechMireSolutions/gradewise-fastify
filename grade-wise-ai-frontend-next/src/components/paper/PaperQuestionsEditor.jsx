"use client";

import { cn } from "@/lib/cn.js";
import { btn, focusRing } from "@/lib/ui.js";
import { useState } from "react";
import {
  FaPlus,
  FaTrash,
  FaArrowLeft,
  FaDownload,
  FaFileAlt,
} from "react-icons/fa";
import LoadingSpinner from "@/components/ui/LoadingSpinner.jsx";
import MatchingPairsEditor from "./MatchingPairsEditor.jsx";
import { alignMatchingRows, buildMatchingAnswerMap } from "@/utils/matchingColumns.js";
import { isRTLLanguage } from "@/utils/translations.js";
import { OPTION_LETTERS, PAPER_QUESTION_TYPES } from "./paperModalHelpers.js";

export default function PaperQuestionsEditor({
  questions = [],
  onChangeQuestions,
  onSaveAndDownload,
  onCancel,
  loading = false,
  language = "en",
  assessmentTitle = "",
}) {
  const [localQuestions, setLocalQuestions] = useState(() => {
    if (questions && questions.length > 0) return JSON.parse(JSON.stringify(questions));
    return [
      {
        questionNumber: 1,
        questionText: "",
        questionType: "multiple_choice",
        options: ["Option A", "Option B", "Option C", "Option D"],
        marks: 1,
      },
    ];
  });

  const isRtl = isRTLLanguage(language);
  const isQuranic = isRtl;

  const handleUpdate = (updated) => {
    setLocalQuestions(updated);
    if (typeof onChangeQuestions === "function") {
      onChangeQuestions(updated);
    }
  };

  const handleQuestionTextChange = (idx, text) => {
    const next = [...localQuestions];
    next[idx] = { ...next[idx], questionText: text };
    handleUpdate(next);
  };

  const handleQuestionTypeChange = (idx, type) => {
    const next = [...localQuestions];
    const current = next[idx];
    let options = current.options;

    let matchingFields = {};
    if (type === "multiple_choice" && (!options || options.length < 2)) {
      options = ["Option A", "Option B", "Option C", "Option D"];
    } else if (type === "true_false") {
      options = ["True", "False"];
    } else if (type === "matching") {
      options = undefined;
      const aligned = alignMatchingRows(current, language);
      const leftItems = aligned.leftItems.length > 0 ? aligned.leftItems : ["", "", ""];
      const rightItems = aligned.rightItems.length > 0 ? aligned.rightItems : ["", "", ""];
      matchingFields = {
        leftItems,
        rightItems,
        correctAnswer: buildMatchingAnswerMap(leftItems, rightItems),
      };
    } else if (["short_answer", "fill_in_the_blank"].includes(type)) {
      options = undefined;
    }

    next[idx] = { ...current, questionType: type, options, ...matchingFields };
    handleUpdate(next);
  };

  const handleMatchingChange = (qIdx, updatedQuestion) => {
    const next = [...localQuestions];
    next[qIdx] = updatedQuestion;
    handleUpdate(next);
  };

  const handleMarksChange = (idx, marksVal) => {
    const num = Math.max(0.5, Number(marksVal) || 1);
    const next = [...localQuestions];
    next[idx] = { ...next[idx], marks: num };
    handleUpdate(next);
  };

  const handleOptionChange = (qIdx, optIdx, optVal) => {
    const next = [...localQuestions];
    const q = { ...next[qIdx] };
    const opts = [...(q.options || [])];
    opts[optIdx] = optVal;
    q.options = opts;
    next[qIdx] = q;
    handleUpdate(next);
  };

  const handleAddOption = (qIdx) => {
    const next = [...localQuestions];
    const q = { ...next[qIdx] };
    const opts = [...(q.options || [])];
    if (opts.length >= 8) return;
    const nextLetter = OPTION_LETTERS[opts.length] || `Option ${opts.length + 1}`;
    opts.push(`Option ${nextLetter}`);
    q.options = opts;
    next[qIdx] = q;
    handleUpdate(next);
  };

  const handleRemoveOption = (qIdx, optIdx) => {
    const next = [...localQuestions];
    const q = { ...next[qIdx] };
    const opts = [...(q.options || [])];
    if (opts.length <= 2) return;
    opts.splice(optIdx, 1);
    q.options = opts;
    next[qIdx] = q;
    handleUpdate(next);
  };

  const handleAddQuestion = () => {
    const newQ = {
      questionNumber: localQuestions.length + 1,
      questionText: "",
      questionType: "multiple_choice",
      options: ["Option A", "Option B", "Option C", "Option D"],
      marks: 1,
    };
    handleUpdate([...localQuestions, newQ]);
  };

  const handleRemoveQuestion = (idx) => {
    if (localQuestions.length <= 1) return;
    const next = localQuestions.filter((_, i) => i !== idx).map((q, i) => ({
      ...q,
      questionNumber: i + 1,
    }));
    handleUpdate(next);
  };

  const totalCalculatedMarks = localQuestions.reduce((sum, q) => sum + (Number(q.marks) || 1), 0);

  const handleSubmit = () => {
    // Sanitize question numbers and text
    const sanitized = localQuestions.map((q, i) => {
      if (q.questionType === "matching") {
        const { leftItems, rightItems } = alignMatchingRows(q, language);
        return {
          questionNumber: i + 1,
          questionText: q.questionText?.trim() || `Question ${i + 1}`,
          questionType: "matching",
          leftItems,
          rightItems,
          correctAnswer: buildMatchingAnswerMap(leftItems, rightItems),
          marks: Number(q.marks) || 1,
        };
      }
      return {
        questionNumber: i + 1,
        questionText: q.questionText?.trim() || `Question ${i + 1}`,
        questionType: q.questionType || "multiple_choice",
        options: q.questionType === "multiple_choice" || q.questionType === "true_false"
          ? (q.options || []).map((o) => String(o).trim()).filter(Boolean)
          : undefined,
        marks: Number(q.marks) || 1,
      };
    });

    if (typeof onSaveAndDownload === "function") {
      onSaveAndDownload(sanitized);
    }
  };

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
            <p className="text-lg font-extrabold text-foreground">{localQuestions.length}</p>
          </div>
          <div className="h-8 w-px bg-border/80" />
          <div className="text-end">
            <p className="text-xs text-muted-foreground">Total Marks</p>
            <p className="text-lg font-extrabold text-teal-700 dark:text-teal-400">
              {totalCalculatedMarks}
            </p>
          </div>
        </div>
      </div>

      {/* Questions List */}
      <div className="space-y-4 max-h-[55vh] overflow-y-auto overscroll-contain pe-1">
        {localQuestions.map((q, qIdx) => (
          <div
            key={qIdx}
            className="p-4 sm:p-5 rounded-2xl border border-border bg-card/60 hover:bg-card/90 transition duration-200 space-y-3.5 shadow-xs"
          >
            {/* Question Top Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="w-8 h-8 rounded-xl bg-surface-elevated border border-border flex items-center justify-center text-sm font-bold text-foreground shadow-xs">
                  {qIdx + 1}
                </span>

                <select
                  value={q.questionType}
                  aria-label={`Question ${qIdx + 1} type`}
                  onChange={(e) => handleQuestionTypeChange(qIdx, e.target.value)}
                  className={cn(
                    "rounded-xl border border-border bg-input px-3 py-2 min-h-11 sm:min-h-10 text-base sm:text-xs font-semibold text-foreground focus:outline-none focus:border-accent",
                    focusRing
                  )}
                >
                  {PAPER_QUESTION_TYPES.map((t) => (
                    <option key={t.value} value={t.value}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-3">
                <div className="flex items-center gap-1.5">
                  <label htmlFor={`paper-q-marks-${qIdx}`} className="text-xs text-muted-foreground font-medium">
                    Marks:
                  </label>
                  <input
                    id={`paper-q-marks-${qIdx}`}
                    type="number"
                    inputMode="decimal"
                    min="0.5"
                    max="100"
                    step="0.5"
                    value={q.marks || 1}
                    onChange={(e) => handleMarksChange(qIdx, e.target.value)}
                    className={cn(
                      "w-20 rounded-xl border border-border bg-input px-2.5 py-2 min-h-11 sm:min-h-10 text-base sm:text-sm text-center font-bold text-foreground focus:outline-none focus:border-accent",
                      focusRing
                    )}
                  />
                </div>

                {localQuestions.length > 1 && (
                  <button
                    type="button"
                    onClick={() => handleRemoveQuestion(qIdx)}
                    aria-label={`Delete question ${qIdx + 1}`}
                    className={cn(
                      "min-h-11 min-w-11 flex items-center justify-center rounded-xl text-red-700 dark:text-red-400 hover:bg-red-500/10 transition-colors cursor-pointer",
                      focusRing
                    )}
                    title="Delete Question"
                  >
                    <FaTrash className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>

            {/* Question Text */}
            <div>
              <textarea
                rows={2}
                aria-label={`Question ${qIdx + 1} text`}
                value={q.questionText}
                onChange={(e) => handleQuestionTextChange(qIdx, e.target.value)}
                placeholder="Enter question text here..."
                dir={isRtl ? "rtl" : "ltr"}
                className={cn(
                  "w-full [field-sizing:content] min-h-[4.5rem] max-h-[16rem] resize-y rounded-xl border border-border bg-input px-3.5 py-2.5 text-base sm:text-sm text-foreground placeholder:text-subtle-foreground focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/15 transition",
                  focusRing,
                  isQuranic && "font-quran text-lg sm:text-base"
                )}
              />
            </div>

            {/* Matching Pairs Editor */}
            {q.questionType === "matching" && (
              <MatchingPairsEditor
                question={q}
                language={language}
                onChange={(updated) => handleMatchingChange(qIdx, updated)}
              />
            )}

            {/* MCQ Options Editor */}
            {q.questionType === "multiple_choice" && (
              <div className="space-y-2 pt-1 border-t border-border/50">
                <div className="flex items-center justify-between text-xs font-semibold text-muted-foreground mb-1">
                  <span>Options / Choices:</span>
                  <span>({q.options?.length || 0} options)</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {(q.options || []).map((opt, optIdx) => (
                    <div key={optIdx} className="flex items-center gap-2">
                      <span className="w-7 h-7 rounded-lg bg-surface-elevated border border-border flex items-center justify-center text-xs font-bold text-muted-foreground shrink-0">
                        {OPTION_LETTERS[optIdx] || optIdx + 1}
                      </span>
                      <input
                        type="text"
                        aria-label={`Question ${qIdx + 1} option ${OPTION_LETTERS[optIdx] || optIdx + 1}`}
                        value={opt}
                        onChange={(e) => handleOptionChange(qIdx, optIdx, e.target.value)}
                        placeholder={`Option ${optIdx + 1}`}
                        dir={isRtl ? "rtl" : "ltr"}
                        className={cn(
                          "flex-1 min-w-0 rounded-xl border border-border bg-input px-3 py-2 min-h-11 sm:min-h-10 text-base sm:text-sm text-foreground focus:outline-none focus:border-accent",
                          focusRing,
                          isQuranic && "font-quran"
                        )}
                      />
                      {(q.options || []).length > 2 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveOption(qIdx, optIdx)}
                          aria-label={`Remove option ${OPTION_LETTERS[optIdx] || optIdx + 1} from question ${qIdx + 1}`}
                          className={cn(
                            "min-h-11 min-w-11 shrink-0 flex items-center justify-center rounded-xl text-muted-foreground hover:text-red-700 dark:hover:text-red-400 hover:bg-red-500/10 transition-colors cursor-pointer",
                            focusRing
                          )}
                          title="Remove this option"
                        >
                          <FaTrash className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>

                {(q.options || []).length < 8 && (
                  <button
                    type="button"
                    onClick={() => handleAddOption(qIdx)}
                    className={cn(
                      "inline-flex min-h-11 items-center gap-1.5 mt-2 px-3.5 py-2 rounded-xl border border-border bg-btn-secondary hover:bg-surface-elevated text-xs font-semibold text-secondary-foreground hover:text-foreground transition-colors cursor-pointer",
                      focusRing
                    )}
                  >
                    <FaPlus className="w-3 h-3" aria-hidden="true" />
                    <span>Add Option</span>
                  </button>
                )}
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Add New Question Button */}
      <button
        type="button"
        onClick={handleAddQuestion}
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
          onClick={handleSubmit}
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
