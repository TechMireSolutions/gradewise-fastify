import { useLayoutEffect, useRef, useState } from "react";
import { FaArrowDown, FaArrowUp } from "react-icons/fa";
import { cn } from "@/lib/cn.js";
import { examTextSmall, focusRing } from "@/lib/ui.js";
import { parseTextList } from "@/config/questionTypes/answerLists.js";
import { toDisplayText } from "@/utils/displayText.js";
import { toPlainText } from "@/utils/plainMath.js";
import { getExamTranslation } from "@/utils/translations.js";
import FormulaText from "../FormulaText.jsx";
import DragGrip from "./DragGrip.jsx";
import usePointerDrag from "./usePointerDrag.js";

function moveItem(items, from, to) {
  const next = items.filter((_, index) => index !== from);
  next.splice(to, 0, items[from]);
  return next;
}

function MoveButton({ icon: Icon, direction, label, onClick, disabled }) {
  return (
    <button
      type="button"
      data-move={direction}
      aria-label={label}
      onClick={onClick}
      disabled={disabled}
      className={cn(
        "flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-border bg-btn-secondary text-secondary-foreground transition-colors hover:bg-surface-elevated disabled:cursor-default disabled:opacity-35",
        focusRing
      )}
    >
      <Icon className="size-3.5" aria-hidden="true" />
    </button>
  );
}

/** Items to drag, or to move with buttons, into the right order. It is no answer until one was moved. */
export default function OrderingBoard({ question, value, onChange, language }) {
  const t = (key) => getExamTranslation(language, key);
  const given = (Array.isArray(question.options) ? question.options : []).map((item) => String(item).trim());
  const saved = parseTextList(value);
  const isOfQuestion = saved?.length === given.length && given.every((item) => saved.includes(item));
  const items = isOfQuestion ? saved : given;

  const listRef = useRef(null);
  /** The button to focus again after its row has moved: `{ item, direction }`. */
  const focusRef = useRef(null);
  const [announcement, setAnnouncement] = useState("");

  const move = (from, to) => {
    if (from === to) return;
    onChange(JSON.stringify(moveItem(items, from, to)));
    setAnnouncement(`${toPlainText(items[from])}: ${to + 1} / ${items.length}`);
  };

  /** The place that the pointer is nearest to. The other rows make room only once the item is let go. */
  const findTarget = ({ clientY }, from) => {
    const rows = [...listRef.current.children];
    const above = rows.filter((row, index) => {
      const { top, height } = row.getBoundingClientRect();
      return index !== from && top + height / 2 < clientY;
    });
    return above.length;
  };
  const { drag, startDrag } = usePointerDrag({ findTarget, onDrop: move });

  useLayoutEffect(() => {
    if (!focusRef.current) return;
    const { item, direction } = focusRef.current;
    focusRef.current = null;
    const row = listRef.current.children[items.indexOf(item)];
    // At the end of the list only the other button still works.
    (row?.querySelector(`[data-move="${direction}"]:not(:disabled)`) ?? row?.querySelector("[data-move]:not(:disabled)"))?.focus();
  });

  const moveByButton = (from, direction) => {
    focusRef.current = { item: items[from], direction };
    move(from, from + (direction === "up" ? -1 : 1));
  };

  if (items.length < 2) return <p className="text-sm text-muted-foreground">{t("questionUnavailable")}</p>;

  return (
    <div className="space-y-3">
      <p className="text-sm text-muted-foreground text-pretty">{t("orderingHint")}</p>
      <ol ref={listRef} className={cn("space-y-2.5", drag && "select-none")} data-testid="ordering-board">
        {items.map((item, index) => {
          const isDragged = drag?.item === index;
          const isTarget = drag && !isDragged && drag.target === index;
          const name = toPlainText(item);
          return (
            <li
              key={item}
              onPointerDown={(event) => {
                if (!event.target.closest("button")) startDrag(event, index);
              }}
              className={cn(
                "relative flex cursor-grab items-center gap-3 rounded-lg border bg-input p-2.5 ps-3 active:cursor-grabbing",
                isDragged ? "border-primary bg-primary/10 opacity-60" : "border-border",
                // The line shows on which side of this row the item will land.
                isTarget && "before:absolute before:inset-x-0 before:h-1 before:rounded-full before:bg-primary",
                isTarget && (drag.target < drag.item ? "before:-top-2" : "before:-bottom-2")
              )}
            >
              <DragGrip />
              <span className="w-6 shrink-0 text-center text-sm font-semibold text-muted-foreground tabular-nums">{index + 1}</span>
              <span className={cn("min-w-0 flex-1 break-words text-sm text-foreground", examTextSmall)}>
                <FormulaText text={toDisplayText(item)} />
              </span>
              <MoveButton icon={FaArrowUp} direction="up" label={`${t("moveUp")}: ${name}`} onClick={() => moveByButton(index, "up")} disabled={index === 0} />
              <MoveButton icon={FaArrowDown} direction="down" label={`${t("moveDown")}: ${name}`} onClick={() => moveByButton(index, "down")} disabled={index === items.length - 1} />
            </li>
          );
        })}
      </ol>
      <p role="status" className="sr-only">{announcement}</p>
    </div>
  );
}
