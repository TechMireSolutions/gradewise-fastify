import { useLayoutEffect, useRef, useState } from "react";
import { FaTimes } from "react-icons/fa";
import { cn } from "@/lib/cn.js";
import { examTextSmall, focusRing } from "@/lib/ui.js";
import { parseSorting } from "@/config/questionTypes/answerLists.js";
import { toDisplayText } from "@/utils/displayText.js";
import { extractMatchingColumns } from "@/utils/matchingColumns.js";
import { toPlainText } from "@/utils/plainMath.js";
import { getExamTranslation } from "@/utils/translations.js";
import FormulaText from "../FormulaText.jsx";
import DragGrip from "./DragGrip.jsx";
import usePointerDrag from "./usePointerDrag.js";

/** Where the items are that are in no group yet, as a place to drop them. */
const TRAY = "";

/** An item to drag, or to choose before choosing its group. */
function SortingItem({ item, isSelected, isDragged, onPress, onToggle, onTakeOut, takeOutLabel }) {
  return (
    <li
      className={cn(
        "flex max-w-full items-stretch rounded-lg border transition-colors",
        isSelected ? "border-primary bg-primary/10 ring-1 ring-primary/40" : "border-border bg-card hover:border-primary/40",
        isDragged && "opacity-50"
      )}
    >
      <button
        type="button"
        data-item={item}
        aria-pressed={isSelected}
        onPointerDown={onPress}
        onClick={onToggle}
        className={cn("flex min-h-11 min-w-0 cursor-grab items-center gap-2 rounded-lg px-3 py-2 text-start active:cursor-grabbing", focusRing)}
      >
        <DragGrip />
        <span className={cn("min-w-0 break-words text-sm text-foreground", examTextSmall)}>
          <FormulaText text={toDisplayText(item)} />
        </span>
      </button>
      {onTakeOut && (
        <button
          type="button"
          onClick={onTakeOut}
          aria-label={`${takeOutLabel}: ${toPlainText(item)}`}
          title={takeOutLabel}
          className={cn("flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-lg text-muted-foreground hover:text-foreground", focusRing)}
        >
          <FaTimes className="size-3.5" aria-hidden="true" />
        </button>
      )}
    </li>
  );
}

/** Items to sort into groups: by dragging, or by choosing an item and then its group. */
export default function SortingBoard({ question, value, onChange, language, contentLanguage = language }) {
  const t = (key) => getExamTranslation(language, key);
  const { leftItems: items, rightItems: groups } = extractMatchingColumns(question, contentLanguage);
  const saved = parseSorting(value);
  const groupOf = (item) => (groups.includes(saved[item]) ? saved[item] : TRAY);

  const [selected, setSelected] = useState(null);
  const [announcement, setAnnouncement] = useState("");
  const boardRef = useRef(null);
  /** The item to focus once it is back above the groups: its button there is a new one. */
  const focusRef = useRef(null);

  const put = (item, group) => {
    setSelected(null);
    if (groupOf(item) === group) return;
    const next = Object.fromEntries(items.map((one) => [one, one === item ? group : groupOf(one)]).filter(([, place]) => place !== TRAY));
    onChange(Object.keys(next).length > 0 ? JSON.stringify(next) : "");
    setAnnouncement(`${toPlainText(item)}: ${toPlainText(group || t("itemsToSort"))}`);
  };

  const findTarget = ({ clientX, clientY }) => {
    const area = document.elementsFromPoint(clientX, clientY).map((element) => element.closest("[data-group]")).find(Boolean);
    return area && boardRef.current.contains(area) ? area.dataset.group : null;
  };
  const { drag, startDrag } = usePointerDrag({ findTarget, onDrop: put });

  useLayoutEffect(() => {
    if (focusRef.current === null) return;
    const item = focusRef.current;
    focusRef.current = null;
    [...boardRef.current.querySelectorAll("[data-item]")].find((button) => button.dataset.item === item)?.focus();
  });

  if (items.length === 0 || groups.length === 0) return <p className="text-sm text-muted-foreground">{t("questionUnavailable")}</p>;

  const renderItem = (item, isInGroup) => (
    <SortingItem
      key={item}
      item={item}
      isSelected={selected === item}
      isDragged={drag?.item === item}
      onPress={(event) => startDrag(event, item)}
      onToggle={(event) => {
        event.stopPropagation();
        setSelected(selected === item ? null : item);
      }}
      takeOutLabel={t("takeOut")}
      onTakeOut={
        isInGroup &&
        ((event) => {
          event.stopPropagation();
          focusRef.current = item;
          put(item, TRAY);
        })
      }
    />
  );
  const getAreaTone = (group) => (drag?.target === group ? "border-primary bg-primary/10" : "border-border bg-input");
  const unsorted = items.filter((item) => groupOf(item) === TRAY);
  const box = boardRef.current?.getBoundingClientRect();

  return (
    <div ref={boardRef} className={cn("relative space-y-4", drag && "select-none")} data-testid="sorting-board">
      <p className="text-sm text-muted-foreground text-pretty">{t("sortingHint")}</p>

      <section data-group={TRAY} aria-label={t("itemsToSort")} className={cn("min-h-16 rounded-xl border border-dashed p-3 transition-colors", getAreaTone(TRAY))}>
        {unsorted.length > 0 ? (
          <ul className="flex flex-wrap gap-2">{unsorted.map((item) => renderItem(item, false))}</ul>
        ) : (
          <p className="py-2 text-center text-sm text-muted-foreground">{t("allSorted")}</p>
        )}
      </section>

      <div className="grid grid-cols-1 gap-3 @sm:grid-cols-2 @2xl:grid-cols-3">
        {groups.map((group) => {
          const inside = items.filter((item) => groupOf(item) === group);
          return (
            <section
              key={group}
              data-group={group}
              aria-label={toPlainText(group)}
              // The name of the group is the button for the keyboard. Its whole box works for a mouse or finger.
              onClick={() => selected !== null && put(selected, group)}
              className={cn("rounded-xl border p-3 transition-colors", getAreaTone(group), selected !== null && "cursor-pointer hover:border-primary/60")}
            >
              <button
                type="button"
                aria-disabled={selected === null}
                className={cn(
                  "mb-2 flex min-h-11 w-full items-center justify-between gap-2 rounded-lg px-2 text-start",
                  selected === null ? "cursor-default" : "cursor-pointer bg-primary/10 text-primary",
                  focusRing
                )}
              >
                <span className={cn("min-w-0 break-words text-sm font-semibold", examTextSmall)}>
                  <FormulaText text={toDisplayText(group)} />
                </span>
                <span className="text-xs text-muted-foreground tabular-nums">{inside.length}</span>
              </button>
              {inside.length > 0 ? (
                <ul className="flex flex-wrap gap-2">{inside.map((item) => renderItem(item, true))}</ul>
              ) : (
                <p className="px-2 pb-2 text-sm text-muted-foreground">{t("emptyGroup")}</p>
              )}
            </section>
          );
        })}
      </div>

      {drag && box && (
        <div
          aria-hidden="true"
          style={{ left: drag.x - box.left, top: drag.y - box.top }}
          className="pointer-events-none absolute z-30 max-w-56 -translate-x-1/2 -translate-y-1/2 truncate rounded-lg border border-primary bg-card px-3 py-2 text-sm text-foreground shadow-lg"
        >
          <FormulaText text={toDisplayText(drag.item)} />
        </div>
      )}
      <p role="status" className="sr-only">{announcement}</p>
    </div>
  );
}
