"use client";

import { cn } from "@/lib/cn.js";
import { getExamTranslation, isRTLLanguage } from "@/utils/translations.js";
import { deterministicShuffleIndices, getPairColor } from "@/utils/matchingBoardUtils.js";
import { LeftMatchCard, RightMatchCard } from "./matching-board/MatchingCards.jsx";
import MatchingLines from "./matching-board/MatchingLines.jsx";
import MatchingToolbar from "./matching-board/MatchingToolbar.jsx";
import useMatchingBoard from "./matching-board/useMatchingBoard.js";

const COLUMNS =
  "grid grid-cols-[minmax(0,46%)_minmax(0,1fr)] sm:grid-cols-[minmax(0,38%)_minmax(0,1fr)] gap-4 sm:gap-12 md:gap-16";

/**
 * Shared interactive matching board used by both instructor preview and live
 * student exam. Supports pointer drag from Column A to Column B as well as
 * accessible click-A-then-B pairing, with full RTL mirroring.
 */
export default function InteractiveMatchingBoard({
  leftItems,
  rightItems,
  language = "en",
  matches,
  resetKey,
  onAssignMatch,
  onClearLeft,
  onReset,
  onShowAnswers,
  mode = "exam",
  testId,
}) {
  const isPreview = mode === "preview";
  const isRTL = isRTLLanguage(language);
  const t = (key) => getExamTranslation(language, key);
  const board = useMatchingBoard({
    matches,
    resetKey,
    isPreview,
    onAssignMatch,
    onReset,
    onShowAnswers,
  });
  const { dragState, selectedLeft } = board;

  // The preview can still show one column when the other is empty.
  const emptyColumns = [leftItems, rightItems].filter((items) => items.length === 0).length;
  if (emptyColumns > (isPreview ? 1 : 0)) {
    return <p className="text-sm text-muted-foreground text-pretty">{t("matchingUnavailable")}</p>;
  }

  const pairs = Object.entries(matches).map(([left, right]) => [Number(left), right]);
  const matchedRightToLeft = new Map(pairs.map(([left, right]) => [right, left]));

  return (
    <div dir={isRTL ? "rtl" : "ltr"} className="space-y-3" data-testid={testId}>
      <MatchingToolbar
        t={t}
        isPreview={isPreview}
        matchedCount={pairs.length}
        correctCount={pairs.filter(([left, right]) => left === right).length}
        total={leftItems.length}
        onShowAnswers={onShowAnswers && board.handleShowAnswersClick}
        onReset={board.handleResetClick}
      />

      <div className={cn(COLUMNS, "px-1")}>
        <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground text-start">
          {t("columnA")}
        </p>
        <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground text-start">
          {t("columnB")}
        </p>
      </div>

      {/* A card grows while something is dragged over it, so its line is measured again once it settles. */}
      <div
        ref={board.boardRef}
        onTransitionEnd={board.measureLines}
        className={cn("relative", dragState && "select-none")}
      >
        <MatchingLines lineCoords={board.lineCoords} dragState={dragState} isPreview={isPreview} />

        <div className={cn(COLUMNS, "items-stretch")}>
          <div className="flex flex-col justify-between gap-2.5">
            {leftItems.map((text, leftIdx) => (
              <LeftMatchCard
                key={leftIdx}
                number={leftIdx + 1}
                text={text}
                columnLabel={t("columnA")}
                removeMatchLabel={t("removeMatch")}
                isRTL={isRTL}
                isPreview={isPreview}
                isSelected={selectedLeft === leftIdx}
                isDragging={dragState?.leftIdx === leftIdx}
                isMatched={matches[leftIdx] !== undefined}
                isCorrect={isPreview && matches[leftIdx] === leftIdx}
                pairColor={isPreview ? undefined : getPairColor(leftIdx)}
                dotRef={board.registerLeftDot(leftIdx)}
                onPointerDown={(e) => board.handleLeftPointerDown(e, leftIdx)}
                onToggle={() => board.toggleLeft(leftIdx)}
                onClear={() => onClearLeft(leftIdx)}
              />
            ))}
          </div>

          <div className="flex flex-col justify-between gap-2.5">
            {deterministicShuffleIndices(rightItems).map((rightIdx, displayIdx) => {
              const matchedLeft = matchedRightToLeft.get(rightIdx);
              const isMatched = matchedLeft !== undefined;
              return (
                <RightMatchCard
                  key={rightIdx}
                  letter={String.fromCharCode(65 + displayIdx)}
                  text={rightItems[rightIdx] ?? ""}
                  columnLabel={t("columnB")}
                  isRTL={isRTL}
                  isPreview={isPreview}
                  isHovered={dragState?.hoverRightOrigIdx === rightIdx}
                  canReceive={selectedLeft !== null}
                  isMatched={isMatched}
                  isCorrect={isPreview && matchedLeft === rightIdx}
                  pairColor={!isPreview && isMatched ? getPairColor(matchedLeft) : undefined}
                  cardRef={board.registerRightCard(rightIdx)}
                  dotRef={board.registerRightDot(rightIdx)}
                  onSelect={() => board.handleRightClick(rightIdx)}
                />
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
