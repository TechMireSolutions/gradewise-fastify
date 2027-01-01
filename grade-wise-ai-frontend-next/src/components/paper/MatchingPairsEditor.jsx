"use client";

import { cn } from "@/lib/cn.js";
import { examInputSmall, focusRing } from "@/lib/ui.js";
import { buildMatchingAnswerMap } from "@/utils/matchingColumns.js";
import { isRTLLanguage } from "@/utils/translations.js";
import { AddRowButton, RemoveRowButton } from "./PaperRowButtons.jsx";
import { MAX_EXTRA_ITEMS, OPTION_LETTERS, getEditableRows } from "./paperModalHelpers.js";

function PairInput({ label, value, onChange, isRtl }) {
  return (
    <input
      type="text"
      aria-label={label}
      placeholder={label}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      dir={isRtl ? "rtl" : "ltr"}
      className={cn(
        "min-w-0 flex-1 rounded-lg border border-border bg-card px-3 py-2 min-h-11 sm:min-h-10 text-base sm:text-sm text-foreground focus:outline-none focus:border-primary",
        focusRing,
        examInputSmall
      )}
    />
  );
}

/**
 * Instructor editor for 1-to-1 matching rows. Each row keeps its left prompt
 * and right answer on one full-width line; the dropdown lets the instructor
 * change which option is matched with that line (swapping options keeps every
 * pair unique).
 */
export default function MatchingPairsEditor({ question, language = "en", onChange, t }) {
  const { leftItems, rightItems, extraItems } = getEditableRows(question, language);
  const count = Math.max(leftItems.length, rightItems.length);
  const isRtl = isRTLLanguage(language);

  const commit = (nextLeft, nextRight, nextExtra = extraItems) => {
    onChange({
      ...question,
      leftItems: nextLeft,
      rightItems: nextRight,
      extraItems: nextExtra,
      correctAnswer: buildMatchingAnswerMap(nextLeft, nextRight),
    });
  };

  const handleLeftChange = (rowIdx, value) => {
    const next = [...leftItems];
    next[rowIdx] = value;
    commit(next, [...rightItems]);
  };

  const handleRightTextChange = (rowIdx, value) => {
    const next = [...rightItems];
    next[rowIdx] = value;
    commit([...leftItems], next);
  };

  const handleMatchChange = (rowIdx, chosenIndexRaw) => {
    const chosenIdx = Number(chosenIndexRaw);
    if (!Number.isInteger(chosenIdx) || chosenIdx < 0 || chosenIdx >= rightItems.length || chosenIdx === rowIdx) return;
    const next = [...rightItems];
    [next[rowIdx], next[chosenIdx]] = [next[chosenIdx], next[rowIdx]];
    commit([...leftItems], next);
  };

  const commitExtras = (next) => commit(leftItems, rightItems, next);

  const handleAddPair = () => {
    if (count >= 10) return;
    commit([...leftItems, ""], [...rightItems, ""]);
  };

  const handleRemovePair = (rowIdx) => {
    if (count <= 2) return;
    commit(
      leftItems.filter((_, i) => i !== rowIdx),
      rightItems.filter((_, i) => i !== rowIdx)
    );
  };

  return (
    <div dir={isRtl ? "rtl" : "ltr"} className="space-y-2 pt-1 border-t border-border/50">
      <div className="flex items-center justify-between text-xs font-semibold text-muted-foreground">
        <span>{t("pairs")}</span>
        <span>{count}</span>
      </div>

      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="flex flex-col sm:flex-row items-start gap-2 rounded-lg border border-border bg-input p-2.5">
          <div className="flex w-full sm:w-[35%] shrink-0 items-center gap-2">
            <span className="text-xs font-semibold text-muted-foreground tabular-nums">{i + 1}.</span>
            <PairInput
              label={`${t("leftItem")} ${i + 1}`}
              value={leftItems[i] ?? ""}
              onChange={(value) => handleLeftChange(i, value)}
              isRtl={isRtl}
            />
          </div>

          <div className="flex w-full sm:flex-1 items-center gap-2 min-w-0">
            <select
              value={String(i)}
              onChange={(e) => handleMatchChange(i, e.target.value)}
              aria-label={`${t("matchedOption")} ${i + 1}`}
              className={cn(
                "w-14 shrink-0 rounded-lg border border-border bg-card px-2 py-2 min-h-11 sm:min-h-10 text-base sm:text-sm font-semibold text-foreground focus:outline-none focus:border-primary",
                focusRing
              )}
            >
              {rightItems.map((_opt, idx) => (
                <option key={idx} value={String(idx)}>
                  {OPTION_LETTERS[idx] ?? idx + 1}
                </option>
              ))}
            </select>
            <PairInput
              label={`${t("matchedAnswer")} ${i + 1}`}
              value={rightItems[i] ?? ""}
              onChange={(value) => handleRightTextChange(i, value)}
              isRtl={isRtl}
            />
            {count > 2 && (
              <RemoveRowButton
                label={`${t("removePair")} ${i + 1}`}
                title={t("removePair")}
                onClick={() => handleRemovePair(i)}
              />
            )}
          </div>
        </div>
      ))}

      {count < 10 && (
        <AddRowButton onClick={handleAddPair}>{t("addPair")}</AddRowButton>
      )}

      {extraItems.length > 0 && (
        <p className="pt-1 text-xs font-semibold text-muted-foreground">{t("extraItems")}</p>
      )}
      {extraItems.map((item, i) => (
        <div key={i} className="flex items-center gap-2 rounded-lg border border-border bg-input p-2.5">
          <PairInput
            label={`${t("extraItem")} ${i + 1}`}
            value={item}
            onChange={(value) => commitExtras(extraItems.map((old, index) => (index === i ? value : old)))}
            isRtl={isRtl}
          />
          <RemoveRowButton
            label={`${t("removeExtraItem")} ${i + 1}`}
            title={t("removeExtraItem")}
            onClick={() => commitExtras(extraItems.filter((_, index) => index !== i))}
          />
        </div>
      ))}
      {extraItems.length < MAX_EXTRA_ITEMS && (
        <AddRowButton onClick={() => commitExtras([...extraItems, ""])}>{t("addExtraItem")}</AddRowButton>
      )}
    </div>
  );
}
