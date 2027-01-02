import { cn } from "@/lib/cn.js";
import { examText, examInputSmall, focusRing } from "@/lib/ui.js";
import { FormFieldError } from "@/components/ui";
import { QUESTION_TYPE_NAMES } from "@/config/questionTypes/index.js";
import { isRTLLanguage } from "@/utils/translations.js";
import CorrectAnswerField from "./CorrectAnswerField.jsx";
import MatchingPairsEditor from "./MatchingPairsEditor.jsx";
import { AddRowButton, RemoveRowButton } from "./PaperRowButtons.jsx";
import SortingEditor from "./SortingEditor.jsx";
import { QuestionActions } from "./QuestionActions.jsx";
import { OPTION_LETTERS, getMaxOptions, getPaperBody, getQuestionProblem } from "./paperModalHelpers.js";

const getOptionLetter = (index) => OPTION_LETTERS[index] || index + 1;

function QuestionOptionsEditor({ question, index, language, editor, t }) {
  const isRtl = isRTLLanguage(language);
  const number = index + 1;
  const options = question.options || [];
  /** A word bank is edited like choices, under other names. */
  const body = getPaperBody(question.questionType);
  const names = {
    gap: { list: t("wordBank"), one: t("word"), add: t("addWord"), remove: t("removeWord") },
    order: { list: t("orderedItems"), one: t("item"), add: t("addItem"), remove: t("removeItem"), hint: t("orderHint") },
  }[body] ?? { list: t("options"), one: t("option"), add: t("addOption"), remove: t("removeOption") };
  const getName = (optionIndex) => (body === "order" ? optionIndex + 1 : getOptionLetter(optionIndex));

  return (
    <div className="space-y-2 pt-1 border-t border-border/50">
      <div className="flex items-center justify-between text-xs font-semibold text-muted-foreground mb-1">
        <span>{names.list}</span>
        <span>{options.length}</span>
      </div>
      {names.hint && <p className="text-xs text-muted-foreground text-pretty">{names.hint}</p>}

      <div className={cn("grid grid-cols-1 gap-2.5", body !== "order" && "sm:grid-cols-2")}>
        {options.map((opt, optIdx) => (
          <div key={optIdx} className="flex items-center gap-2">
            <span className="w-7 h-7 rounded-md bg-surface-elevated border border-border flex items-center justify-center text-xs font-semibold text-muted-foreground shrink-0">
              {getName(optIdx)}
            </span>
            <input
              type="text"
              aria-label={`${t("question")} ${number}, ${names.one} ${getName(optIdx)}`}
              value={opt}
              onChange={(e) => editor.changeOption(index, optIdx, e.target.value)}
              placeholder={`${names.one} ${getName(optIdx)}`}
              dir={isRtl ? "rtl" : "ltr"}
              className={cn(
                "flex-1 min-w-0 rounded-lg border border-border bg-input px-3 py-2 min-h-11 sm:min-h-10 text-base sm:text-sm text-foreground focus:outline-hidden focus:border-primary",
                focusRing,
                examInputSmall
              )}
            />
            {options.length > 2 && (
              <RemoveRowButton
                label={`${names.remove} ${getName(optIdx)}, ${t("question")} ${number}`}
                title={names.remove}
                onClick={() => editor.removeOption(index, optIdx)}
              />
            )}
          </div>
        ))}
      </div>

      {options.length < getMaxOptions(question.questionType) && (
        <AddRowButton onClick={() => editor.addOption(index)} className="mt-2">{names.add}</AddRowButton>
      )}
    </div>
  );
}

/** One question of the paper editor. `editor` comes from `useQuestionEditor`. */
export default function PaperQuestionCard({ question, index, language, editor, showProblem, t }) {
  const isRtl = isRTLLanguage(language);
  const number = index + 1;
  const body = getPaperBody(question.questionType);
  const problem = showProblem ? getQuestionProblem(question, language) : null;

  const isReplacing = editor.replacingId === question.id;
  const failure = editor.failure?.id === question.id ? editor.failure.message : null;

  return (
    <fieldset
      data-question={question.id}
      disabled={isReplacing}
      aria-busy={isReplacing || undefined}
      className={cn(
        "min-w-0 p-4 sm:p-5 rounded-xl border border-border bg-card/60 hover:bg-card/90 transition duration-200 space-y-3.5",
        isReplacing && "opacity-70"
      )}
    >
      {/* Question Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="w-8 h-8 rounded-lg bg-surface-elevated border border-border flex items-center justify-center text-sm font-semibold text-foreground">
            {number}
          </span>

          <select
            value={question.questionType}
            aria-label={`${t("questionType")} ${number}`}
            onChange={(e) => editor.changeType(index, e.target.value)}
            className={cn(
              "rounded-lg border border-border bg-input px-3 py-2 min-h-11 sm:min-h-10 text-base sm:text-xs font-semibold text-foreground focus:outline-hidden focus:border-primary",
              focusRing
            )}
          >
            {QUESTION_TYPE_NAMES.map((type) => (
              <option key={type} value={type}>
                {t(`type_${type}`)}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1.5">
            <label htmlFor={`paper-q-marks-${index}`} className="text-xs text-muted-foreground font-medium">
              {t("marks")}:
            </label>
            <input
              id={`paper-q-marks-${index}`}
              type="number"
              inputMode="decimal"
              min="0.5"
              max="100"
              step="0.5"
              value={question.marks}
              onChange={(e) => editor.update(index, { marks: e.target.value })}
              className={cn(
                "w-20 rounded-lg border border-border bg-input px-2.5 py-2 min-h-11 sm:min-h-10 text-base sm:text-sm text-center font-semibold text-foreground focus:outline-hidden focus:border-primary",
                focusRing
              )}
            />
          </div>

          <QuestionActions index={index} editor={editor} t={t} />
        </div>
      </div>

      {/* Question Text */}
      <div>
        <textarea
          id={`paper-q-text-${index}`}
          data-action="text"
          rows={2}
          aria-label={`${t("questionText")} ${number}`}
          value={question.questionText}
          onChange={(e) => editor.update(index, { questionText: e.target.value })}
          placeholder={t("questionText")}
          dir={isRtl ? "rtl" : "ltr"}
          className={cn(
            "w-full [field-sizing:content] min-h-[4.5rem] max-h-[16rem] resize-y rounded-lg border border-border bg-input px-3.5 py-2.5 text-base sm:text-sm text-foreground placeholder:text-subtle-foreground focus:outline-hidden focus:border-primary focus:ring-2 focus:ring-primary/15 transition",
            focusRing,
            isRtl && "text-lg sm:text-base",
            examText
          )}
        />
      </div>

      {/* Matching Pairs Editor */}
      {body === "columns" && (
        <MatchingPairsEditor
          question={question}
          language={language}
          t={t}
          onChange={(updated) => editor.update(index, updated)}
        />
      )}

      {body === "groups" && (
        <SortingEditor question={question} language={language} t={t} onChange={(updated) => editor.update(index, updated)} />
      )}

      {(["choices", "checkboxes", "order"].includes(body) || (body === "gap" && question.options)) && (
        <QuestionOptionsEditor question={question} index={index} language={language} editor={editor} t={t} />
      )}

      {/* The answers of the others are part of what is edited above. */}
      {!["columns", "groups", "order"].includes(body) && (
        <CorrectAnswerField question={question} index={index} language={language} editor={editor} t={t} />
      )}

      {isReplacing && (
        <p role="status" className="text-sm text-muted-foreground">
          {t("replacing")}
        </p>
      )}
      <FormFieldError message={failure ?? (problem && t(problem))} />
    </fieldset>
  );
}
