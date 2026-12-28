"use client";

import { cn } from "@/lib/cn.js";
import { FaPlus, FaTrash } from "react-icons/fa";
import { alignMatchingRows, buildMatchingAnswerMap } from "@/utils/matchingColumns.js";

const OPTION_LETTERS = "ABCDEFGHIJ";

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
  const isRtl = ["ur", "ar", "fa"].includes(language?.toLowerCase());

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
              value={leftItems[i] ?? ""}
              onChange={(e) => handleLeftChange(i, e.target.value)}
              placeholder={`Left item ${i + 1}`}
              dir={isRtl ? "rtl" : "ltr"}
              className="min-w-0 flex-1 rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs text-foreground focus:outline-none focus:border-accent"
            />
          </div>

          <div className="flex w-full sm:flex-1 items-center gap-2 min-w-0">
            <select
              value={String(i)}
              onChange={(e) => handleMatchChange(i, e.target.value)}
              aria-label={`Matched option for row ${i + 1}`}
              className="w-14 shrink-0 rounded-lg border border-border bg-card px-1.5 py-1.5 text-xs font-bold text-foreground focus:outline-none focus:border-accent"
            >
              {rightItems.map((_opt, idx) => (
                <option key={idx} value={String(idx)}>
                  {OPTION_LETTERS[idx] ?? idx + 1}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={rightItems[i] ?? ""}
              onChange={(e) => handleRightTextChange(i, e.target.value)}
              placeholder={`Matched answer ${i + 1}`}
              dir={isRtl ? "rtl" : "ltr"}
              className={cn(
                "min-w-0 flex-1 rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs text-foreground focus:outline-none focus:border-accent",
                isRtl && "font-quran"
              )}
            />
            {count > 2 && (
              <button
                type="button"
                onClick={() => handleRemovePair(i)}
                className="text-muted-foreground hover:text-red-500 p-1.5 transition-colors cursor-pointer shrink-0"
                title="Remove this pair"
              >
                <FaTrash className="w-3 h-3" />
              </button>
            )}
          </div>
        </div>
      ))}

      {count < 10 && (
        <button
          type="button"
          onClick={handleAddPair}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border bg-btn-secondary hover:bg-surface-elevated text-xs font-semibold text-secondary-foreground hover:text-foreground transition-colors cursor-pointer"
        >
          <FaPlus className="w-2.5 h-2.5" />
          <span>Add Pair</span>
        </button>
      )}
    </div>
  );
}
