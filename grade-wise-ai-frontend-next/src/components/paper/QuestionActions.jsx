import { FaArrowDown, FaArrowUp, FaCopy, FaSyncAlt, FaTrash, FaUndo } from "react-icons/fa";
import { Button } from "@/components/ui";
import { cn } from "@/lib/cn.js";
import { focusRing } from "@/lib/ui.js";
import { findNeighbour } from "./questionOrder.js";

function ActionButton({ icon: Icon, action, label, name = label, className, ...props }) {
  return (
    <button
      type="button"
      data-action={action}
      aria-label={name}
      title={label}
      className={cn(
        "min-h-11 min-w-11 flex items-center justify-center rounded-lg text-muted-foreground hover:text-foreground hover:bg-surface-elevated transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-40",
        focusRing,
        className
      )}
      {...props}
    >
      <Icon className="w-3.5 h-3.5" aria-hidden="true" />
    </button>
  );
}

/** Move, copy, replace and delete buttons of one question. */
export function QuestionActions({ index, editor, t }) {
  const { questions } = editor;
  const number = index + 1;
  const labels = (key) => ({ label: t(key), name: `${t(key)}, ${t("question")} ${number}` });
  return (
    <div className="flex flex-wrap items-center">
      <ActionButton icon={FaArrowUp} action="up" {...labels("moveUp")} disabled={findNeighbour(questions, index, -1) < 0} onClick={() => editor.moveQuestion(index, -1)} />
      <ActionButton icon={FaArrowDown} action="down" {...labels("moveDown")} disabled={findNeighbour(questions, index, 1) < 0} onClick={() => editor.moveQuestion(index, 1)} />
      <ActionButton icon={FaCopy} action="duplicate" {...labels("duplicateQuestion")} disabled={!editor.canAdd} onClick={() => editor.duplicateQuestion(index)} />
      <ActionButton icon={FaSyncAlt} action="replace" {...labels("replaceQuestion")} disabled={Boolean(editor.replacingId)} onClick={() => editor.replaceQuestion(index)} />
      {questions.length > 1 && (
        <ActionButton icon={FaTrash} action="delete" label={t("deleteQuestion")} name={`${t("deleteQuestion")} ${number}`} onClick={() => editor.removeQuestion(index)} className="text-red-700 hover:bg-red-500/10 hover:text-red-700 dark:text-red-400 dark:hover:text-red-400" />
      )}
    </div>
  );
}

/** Says what was deleted or replaced, and brings it back. */
export function UndoBar({ editor, t }) {
  const { kind, question } = editor.undoable;
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary/40 bg-primary/10 p-3 ps-4">
      <p role="status" className="min-w-0 flex-1 text-sm text-foreground">
        <span className="font-semibold">{t(kind === "deleted" ? "questionDeleted" : "questionReplaced")}</span>{" "}
        <span className="line-clamp-1 text-muted-foreground">{question.questionText}</span>
      </p>
      <Button type="button" variant="secondary" size="sm" data-action="undo" onClick={editor.undo}>
        <FaUndo aria-hidden="true" />
        {t("undo")}
      </Button>
    </div>
  );
}
