import { cn } from "@/lib/cn.js";
import { focusRing } from "@/lib/ui.js";
import { FaTrash } from "react-icons/fa";
import { isRTLLanguage } from "@/utils/translations.js";
import MatchingPairsEditor from "./MatchingPairsEditor.jsx";
import { AddRowButton, RemoveRowButton } from "./PaperRowButtons.jsx";
import { OPTION_LETTERS, PAPER_QUESTION_TYPES } from "./paperModalHelpers.js";

const getOptionLetter = (index) => OPTION_LETTERS[index] || index + 1;

function QuestionOptionsEditor({ question, index, language, editor }) {
  const isRtl = isRTLLanguage(language);
  const number = index + 1;
  const options = question.options || [];

  return (
    <div className="space-y-2 pt-1 border-t border-border/50">
      <div className="flex items-center justify-between text-xs font-semibold text-muted-foreground mb-1">
        <span>Options / Choices:</span>
        <span>({options.length} options)</span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {options.map((opt, optIdx) => (
          <div key={optIdx} className="flex items-center gap-2">
            <span className="w-7 h-7 rounded-lg bg-surface-elevated border border-border flex items-center justify-center text-xs font-bold text-muted-foreground shrink-0">
              {getOptionLetter(optIdx)}
            </span>
            <input
              type="text"
              aria-label={`Question ${number} option ${getOptionLetter(optIdx)}`}
              value={opt}
              onChange={(e) => editor.changeOption(index, optIdx, e.target.value)}
              placeholder={`Option ${optIdx + 1}`}
              dir={isRtl ? "rtl" : "ltr"}
              className={cn(
                "flex-1 min-w-0 rounded-xl border border-border bg-input px-3 py-2 min-h-11 sm:min-h-10 text-base sm:text-sm text-foreground focus:outline-none focus:border-accent",
                focusRing,
                isRtl && "font-quran"
              )}
            />
            {options.length > 2 && (
              <RemoveRowButton
                label={`Remove option ${getOptionLetter(optIdx)} from question ${number}`}
                title="Remove this option"
                onClick={() => editor.removeOption(index, optIdx)}
              />
            )}
          </div>
        ))}
      </div>

      {options.length < 8 && (
        <AddRowButton onClick={() => editor.addOption(index)} className="mt-2">Add Option</AddRowButton>
      )}
    </div>
  );
}

/** One question of the paper editor. `editor` comes from `usePaperQuestions`. */
export default function PaperQuestionCard({ question, index, language, editor }) {
  const isRtl = isRTLLanguage(language);
  const number = index + 1;

  return (
    <div
      className="p-4 sm:p-5 rounded-2xl border border-border bg-card/60 hover:bg-card/90 transition duration-200 space-y-3.5 shadow-xs"
    >
      {/* Question Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="w-8 h-8 rounded-xl bg-surface-elevated border border-border flex items-center justify-center text-sm font-bold text-foreground shadow-xs">
            {number}
          </span>

          <select
            value={question.questionType}
            aria-label={`Question ${number} type`}
            onChange={(e) => editor.changeType(index, e.target.value)}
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
            <label htmlFor={`paper-q-marks-${index}`} className="text-xs text-muted-foreground font-medium">
              Marks:
            </label>
            <input
              id={`paper-q-marks-${index}`}
              type="number"
              inputMode="decimal"
              min="0.5"
              max="100"
              step="0.5"
              value={question.marks || 1}
              onChange={(e) => editor.changeMarks(index, e.target.value)}
              className={cn(
                "w-20 rounded-xl border border-border bg-input px-2.5 py-2 min-h-11 sm:min-h-10 text-base sm:text-sm text-center font-bold text-foreground focus:outline-none focus:border-accent",
                focusRing
              )}
            />
          </div>

          {editor.questionList.length > 1 && (
            <button
              type="button"
              onClick={() => editor.removeQuestion(index)}
              aria-label={`Delete question ${number}`}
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
          aria-label={`Question ${number} text`}
          value={question.questionText}
          onChange={(e) => editor.updateQuestion(index, { questionText: e.target.value })}
          placeholder="Enter question text here..."
          dir={isRtl ? "rtl" : "ltr"}
          className={cn(
            "w-full [field-sizing:content] min-h-[4.5rem] max-h-[16rem] resize-y rounded-xl border border-border bg-input px-3.5 py-2.5 text-base sm:text-sm text-foreground placeholder:text-subtle-foreground focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/15 transition",
            focusRing,
            isRtl && "font-quran text-lg sm:text-base"
          )}
        />
      </div>

      {/* Matching Pairs Editor */}
      {question.questionType === "matching" && (
        <MatchingPairsEditor
          question={question}
          language={language}
          onChange={(updated) => editor.updateQuestion(index, updated)}
        />
      )}

      {question.questionType === "multiple_choice" && (
        <QuestionOptionsEditor question={question} index={index} language={language} editor={editor} />
      )}
    </div>
  );
}
