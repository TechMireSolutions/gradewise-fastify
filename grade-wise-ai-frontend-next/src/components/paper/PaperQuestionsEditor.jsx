import { Fragment } from "react";
import { cn } from "@/lib/cn.js";
import { focusRing } from "@/lib/ui.js";
import { FaPlus, FaArrowLeft, FaEye } from "react-icons/fa";
import { Button } from "@/components/ui";
import { UndoBar } from "./QuestionActions.jsx";
import PaperPassageEditor from "./PaperPassageEditor.jsx";
import PaperQuestionCard from "./PaperQuestionCard.jsx";
import useQuestionEditor from "./hooks/useQuestionEditor.js";
import { getEmptyPassages, groupQuestions } from "./paperPassages.js";

function AddQuestionButton({ onClick, disabled, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={cn(
        "w-full min-h-11 py-3 rounded-xl border-2 border-dashed border-border hover:border-primary/60 bg-card/40 hover:bg-primary/5 flex items-center justify-center gap-2 text-sm font-semibold text-secondary-foreground hover:text-foreground transition cursor-pointer disabled:cursor-not-allowed disabled:opacity-50",
        focusRing
      )}
    >
      <FaPlus className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
      <span>{children}</span>
    </button>
  );
}

/**
 * Edits the questions and passages before printing. `showProblems` marks those that cannot be
 * printed yet, and `isLocked` shows them without letting them change.
 */
export default function PaperQuestionsEditor({ assessmentId, questions, passages, totalMarks, onChange, onPassageChange, language, showProblems, isLocked, isRTL, onBack, onPreview, t }) {
  const editor = useQuestionEditor({ questions, passages, onChange, language, assessmentId, t });
  const emptyPassages = showProblems ? getEmptyPassages(questions, passages) : [];
  const totals = [
    { label: t("totalQuestions"), value: questions.length },
    { label: t("totalMarks"), value: totalMarks },
  ];

  const renderGroup = ({ place, items }) => (
    <>
      {items.map(({ question, index }) => (
        <Fragment key={question.id}>
          {editor.isUndoAt(index) && <UndoBar editor={editor} t={t} />}
          <PaperQuestionCard question={question} index={index} language={language} editor={editor} showProblem={showProblems} t={t} />
        </Fragment>
      ))}
      <AddQuestionButton onClick={() => editor.addQuestion(place)} disabled={isLocked || !editor.canAdd}>
        {place === null ? t("addQuestion") : t("addPassageQuestion").replace("{number}", place + 1)}
      </AddQuestionButton>
    </>
  );

  const [plain, ...groups] = groupQuestions(questions, passages);

  return (
    <div className="space-y-6 animate-fade-in">
      <dl className="flex justify-end gap-6">
        {totals.map(({ label, value }) => (
          <div key={label} className="text-end">
            <dt className="text-xs text-muted-foreground">{label}</dt>
            <dd className="text-lg font-semibold text-foreground tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>

      <fieldset ref={editor.listRef} disabled={isLocked} className="min-w-0 space-y-4">
        {renderGroup(plain)}
        {groups.map((group) => (
          <section key={group.place} aria-labelledby={`paper-passage-${group.place + 1}-heading`} className="space-y-4 border-t border-border pt-6">
            <div>
              <h3 id={`paper-passage-${group.place + 1}-heading`} className="text-base font-semibold text-foreground">
                {t("passage")} {group.place + 1}
              </h3>
              <p className="text-xs text-muted-foreground text-pretty">{t("passageSectionHint")}</p>
            </div>
            <PaperPassageEditor
              passage={group.passage}
              number={group.place + 1}
              error={emptyPassages.includes(group.place) ? t("needPassageText") : null}
              onChange={(patch) => onPassageChange(group.place, patch)}
              t={t}
            />
            {renderGroup(group)}
          </section>
        ))}
        {editor.isUndoAt(questions.length) && <UndoBar editor={editor} t={t} />}
      </fieldset>

      <div className="border-t border-border flex flex-col-reverse sm:flex-row items-center justify-between gap-3 pt-4">
        <Button type="button" variant="secondary" onClick={onBack} className="w-full sm:w-auto">
          <FaArrowLeft className={cn(isRTL && "rotate-180")} aria-hidden="true" />
          {t("backToSettings")}
        </Button>
        <Button type="button" variant="success" onClick={onPreview} className="w-full sm:w-auto">
          <FaEye aria-hidden="true" />
          {t("previewPaper")}
        </Button>
      </div>
    </div>
  );
}
