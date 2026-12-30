"use client";

import { cn } from "@/lib/cn.js";
import { focusRing } from "@/lib/ui.js";
import { FaPlus, FaTrash } from "react-icons/fa";
import { alignMatchingRows, buildMatchingAnswerMap } from "@/utils/matchingColumns.js";
import { isRTLLanguage } from "@/utils/translations.js";
import { OPTION_LETTERS } from "./paperModalHelpers.js";

/**
 * Instructor editor for 1-to-1 matching rows. Each row keeps its left prompt
 * and right answer on one full-width line; the dropdown lets the instructor
 * change which option is matched with that line (swapping options keeps every
 * pair unique).
 */
export default function MatchingPairsEditor({ question, language = "en", onChange }) {
  const aligned = alignMatchingRows(question, language);
  const leftItems = aligned.leftItems.length > 0 ? aligned.leftItems : ["", "", ""];
  const rightItems = aligned.rightItems.length > 0 ? aligned.rightItems : ["", "", ""];
  const count = Math.max(leftItems.length, rightItems.length);
  const isRtl = isRTLLanguage(language);

  const commit = (nextLeft, nextRight) => {
    onChange({
      ...question,
      leftItems: nextLeft,
      rightItems: nextRight,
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
        <span>Matching Pairs (change the match for any line):</span>
        <span>{count} pairs</span>
      </div>

      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="flex flex-col sm:flex-row items-start gap-2 rounded-xl border border-border bg-input p-2.5">
          <div className="flex w-full sm:w-[35%] shrink-0 items-center gap-2">
            <span className="text-xs font-bold text-muted-foreground tabular-nums">{i + 1}.</span>
            <input
              type="text"
              aria-label={`Left item ${i + 1}`}
              value={leftItems[i] ?? ""}
              onChange={(e) => handleLeftChange(i, e.target.value)}
              placeholder={`Left item ${i + 1}`}
              dir={isRtl ? "rtl" : "ltr"}
              className={cn(
                "min-w-0 flex-1 rounded-xl border border-border bg-card px-3 py-2 min-h-11 sm:min-h-10 text-base sm:text-sm text-foreground focus:outline-none focus:border-accent",
                focusRing
              )}
            />
          </div>

          <div className="flex w-full sm:flex-1 items-center gap-2 min-w-0">
            <select
              value={String(i)}
              onChange={(e) => handleMatchChange(i, e.target.value)}
              aria-label={`Matched option for row ${i + 1}`}
              className={cn(
                "w-14 shrink-0 rounded-xl border border-border bg-card px-2 py-2 min-h-11 sm:min-h-10 text-base sm:text-sm font-bold text-foreground focus:outline-none focus:border-accent",
                focusRing
              )}
            >
              {rightItems.map((_opt, idx) => (
                <option key={idx} value={String(idx)}>
                  {OPTION_LETTERS[idx] ?? idx + 1}
                </option>
              ))}
            </select>
            <input
              type="text"
              aria-label={`Matched answer ${i + 1}`}
              value={rightItems[i] ?? ""}
              onChange={(e) => handleRightTextChange(i, e.target.value)}
              placeholder={`Matched answer ${i + 1}`}
              dir={isRtl ? "rtl" : "ltr"}
              className={cn(
                "min-w-0 flex-1 rounded-xl border border-border bg-card px-3 py-2 min-h-11 sm:min-h-10 text-base sm:text-sm text-foreground focus:outline-none focus:border-accent",
                focusRing,
                isRtl && "font-quran"
              )}
            />
            {count > 2 && (
              <button
                type="button"
                onClick={() => handleRemovePair(i)}
                aria-label={`Remove matching pair ${i + 1}`}
                className={cn(
                  "min-h-11 min-w-11 shrink-0 flex items-center justify-center rounded-xl text-muted-foreground hover:text-red-700 dark:hover:text-red-400 hover:bg-red-500/10 transition-colors cursor-pointer",
                  focusRing
                )}
                title="Remove this pair"
              >
                <FaTrash className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      ))}

      {count < 10 && (
        <button
          type="button"
          onClick={handleAddPair}
          className={cn(
            "inline-flex min-h-11 items-center gap-1.5 px-3.5 py-2 rounded-xl border border-border bg-btn-secondary hover:bg-surface-elevated text-xs font-semibold text-secondary-foreground hover:text-foreground transition-colors cursor-pointer",
            focusRing
          )}
        >
          <FaPlus className="w-3 h-3" aria-hidden="true" />
          <span>Add Pair</span>
        </button>
      )}
    </div>
  );
}
