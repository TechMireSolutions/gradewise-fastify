"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { focusRing } from "@/lib/ui.js";
import { cn } from "@/lib/cn.js";
import { getExamTranslation, isRTLLanguage } from "@/utils/translations.js";
import {
  PAIR_PALETTE,
  deterministicShuffleIndices,
  buildBezierPath,
  getRelativePoint,
  computeLineCoords,
} from "@/utils/matchingBoardUtils.js";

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
  const columnA = getExamTranslation(language, "columnA");
  const columnB = getExamTranslation(language, "columnB");
  const unavailableMsg = getExamTranslation(language, "matchingUnavailable");
  const matchingHint = getExamTranslation(language, "matchingHint");
  const resetLabel = getExamTranslation(language, "resetMatches");
  const removeMatchLabel = getExamTranslation(language, "removeMatch");
  const showAnswersLabel = getExamTranslation(language, "showAnswers");

  const shuffledRightOrder = deterministicShuffleIndices(rightItems);

  const [selectedLeft, setSelectedLeft] = useState(null);
  const [dragState, setDragState] = useState(null);
  const [lineCoords, setLineCoords] = useState([]);

  const boardRef = useRef(null);
  const leftDotRefs = useRef(new Map());
  const rightDotRefs = useRef(new Map());
  const rightCardRefs = useRef(new Map());
  const onAssignMatchRef = useRef(onAssignMatch);

  useEffect(() => {
    onAssignMatchRef.current = onAssignMatch;
  }, [onAssignMatch]);

  const matchesKey = JSON.stringify(matches);

  useEffect(() => {
    setSelectedLeft(null);
    setDragState(null);
  }, [resetKey]);

  useLayoutEffect(() => {
    setLineCoords(
      computeLineCoords(
        boardRef.current,
        matches,
        leftDotRefs.current,
        rightDotRefs.current,
        isPreview
      )
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [matchesKey, resetKey, isPreview]);

  useEffect(() => {
    const board = boardRef.current;
    if (!board || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => {
      setLineCoords(
        computeLineCoords(
          boardRef.current,
          matches,
          leftDotRefs.current,
          rightDotRefs.current,
          isPreview
        )
      );
    });
    observer.observe(board);
    return () => observer.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [matchesKey, resetKey, isPreview]);

  const findHoveredRight = (clientX, clientY) => {
    for (const [origIdx, cardEl] of rightCardRefs.current.entries()) {
      if (!cardEl) continue;
      const rect = cardEl.getBoundingClientRect();
      if (
        clientX >= rect.left - 8 &&
        clientX <= rect.right + 8 &&
        clientY >= rect.top - 4 &&
        clientY <= rect.bottom + 4
      ) {
        return origIdx;
      }
    }
    return null;
  };

  useEffect(() => {
    if (!dragState) return;

    const handlePointerMove = (e) => {
      const board = boardRef.current;
      if (!board) return;
      const bRect = board.getBoundingClientRect();
      const hoverRightOrigIdx = findHoveredRight(e.clientX, e.clientY);
      setDragState((prev) =>
        prev
          ? {
              ...prev,
              currX: e.clientX - bRect.left,
              currY: e.clientY - bRect.top,
              hoverRightOrigIdx,
            }
          : null
      );
    };

    const handlePointerUp = (e) => {
      const targetRight = findHoveredRight(e.clientX, e.clientY);
      if (targetRight !== null) {
        onAssignMatchRef.current(dragState.leftIdx, targetRight);
        setSelectedLeft(null);
      }
      setDragState(null);
    };

    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", handlePointerUp);
    window.addEventListener("pointercancel", handlePointerUp);
    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", handlePointerUp);
      window.removeEventListener("pointercancel", handlePointerUp);
    };
  }, [dragState]);

  if (isPreview ? leftItems.length === 0 && rightItems.length === 0 : leftItems.length === 0 || rightItems.length === 0) {
    return <p className="text-sm text-muted-foreground text-pretty">{unavailableMsg}</p>;
  }

  const handleLeftPointerDown = (e, leftIdx) => {
    if (e.button !== 0 && e.pointerType === "mouse") return;
    const dotPoint = getRelativePoint(boardRef.current, leftDotRefs.current.get(leftIdx));
    const board = boardRef.current;
    if (!dotPoint || !board) return;
    const bRect = board.getBoundingClientRect();

    setSelectedLeft(leftIdx);
    setDragState({
      leftIdx,
      startX: dotPoint.x,
      startY: dotPoint.y,
      currX: e.clientX - bRect.left,
      currY: e.clientY - bRect.top,
      hoverRightOrigIdx: null,
    });
  };

  const handleRightClick = (rightOrigIdx) => {
    if (selectedLeft !== null) {
      onAssignMatch(selectedLeft, rightOrigIdx);
      setSelectedLeft(null);
    }
  };

  const handleClear = (e, leftIdx) => {
    e.stopPropagation();
    onClearLeft(leftIdx);
  };

  const handleResetClick = () => {
    onReset();
    setSelectedLeft(null);
  };

  const handleShowAnswersClick = () => {
    if (onShowAnswers) {
      onShowAnswers();
      setSelectedLeft(null);
    }
  };

  const matchedCount = Object.keys(matches).length;
  const correctCount = isPreview
    ? Object.entries(matches).filter(([l, r]) => Number(l) === r).length
    : 0;

  const matchedRightToLeft = new Map(
    Object.entries(matches).map(([l, r]) => [r, Number(l)])
  );

  return (
    <div dir={isRTL ? "rtl" : "ltr"} className="space-y-3" data-testid={testId}>
      <div className="flex flex-wrap items-center justify-between gap-2 px-1">
        <p className="text-xs text-muted-foreground">
          {matchingHint}
        </p>
        <div className="flex items-center gap-2">
          {isPreview ? (
            matchedCount > 0 && (
              <span className="rounded-lg border border-border bg-input px-2.5 py-1 text-xs font-medium text-secondary-foreground tabular-nums">
                {correctCount}/{leftItems.length} correct
              </span>
            )
          ) : (
            <span className="rounded-lg border border-border bg-input px-2.5 py-1 text-xs font-medium text-secondary-foreground tabular-nums">
              {matchedCount}/{leftItems.length}
            </span>
          )}
          {isPreview && onShowAnswers && (
            <button
              type="button"
              onClick={handleShowAnswersClick}
              className={cn(
                "rounded-xl border border-indigo-500/30 bg-indigo-500/10 px-3 min-h-11 text-xs font-medium text-indigo-700 dark:text-indigo-300 hover:bg-indigo-500/20 transition cursor-pointer",
                focusRing
              )}
            >
              {showAnswersLabel}
            </button>
          )}
          {matchedCount > 0 && (
            <button
              type="button"
              onClick={handleResetClick}
              className={cn(
                "rounded-xl border border-border bg-input px-3 min-h-11 text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-surface-elevated transition cursor-pointer",
                focusRing
              )}
            >
              {resetLabel}
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-[minmax(0,46%)_minmax(0,1fr)] sm:grid-cols-[minmax(0,38%)_minmax(0,1fr)] gap-4 sm:gap-12 md:gap-16 px-1">
        <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground text-start">
          {columnA}
        </p>
        <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground text-start">
          {columnB}
        </p>
      </div>

      <div ref={boardRef} className={cn("relative", dragState && "select-none")}>
        <svg
          className="pointer-events-none absolute inset-0 h-full w-full overflow-visible z-10"
          aria-hidden="true"
        >
          {lineCoords.map((line) => {
            const color = isPreview
              ? line.isCorrect
                ? "#22c55e"
                : "#ef4444"
              : PAIR_PALETTE[line.leftIdx % PAIR_PALETTE.length];
            return (
              <g key={line.leftIdx}>
                <path
                  d={buildBezierPath(line.x1, line.y1, line.x2, line.y2)}
                  fill="none"
                  stroke={color}
                  strokeWidth={2.75}
                  strokeLinecap="round"
                  opacity={isPreview ? 0.9 : 0.95}
                />
                <circle cx={line.x1} cy={line.y1} r={4} fill={color} />
                <circle cx={line.x2} cy={line.y2} r={4} fill={color} />
              </g>
            );
          })}

          {dragState && (
            <g>
              <path
                d={buildBezierPath(
                  dragState.startX,
                  dragState.startY,
                  dragState.currX,
                  dragState.currY
                )}
                fill="none"
                stroke={PAIR_PALETTE[dragState.leftIdx % PAIR_PALETTE.length]}
                strokeWidth={2.75}
                strokeDasharray="6 4"
                strokeLinecap="round"
              />
              <circle
                cx={dragState.startX}
                cy={dragState.startY}
                r={5}
                fill={PAIR_PALETTE[dragState.leftIdx % PAIR_PALETTE.length]}
              />
            </g>
          )}
        </svg>

        <div className="grid grid-cols-[minmax(0,46%)_minmax(0,1fr)] sm:grid-cols-[minmax(0,38%)_minmax(0,1fr)] gap-4 sm:gap-12 md:gap-16 items-stretch">
          <div className="flex flex-col justify-between gap-2.5">
            {leftItems.map((leftText, leftIdx) => {
              const matchedRight = matches[leftIdx];
              const isMatched = matchedRight !== undefined;
              const isCorrect = isPreview && isMatched && matchedRight === leftIdx;
              const isSelected = selectedLeft === leftIdx;
              const isDraggingThis = dragState?.leftIdx === leftIdx;
              const pairColor = !isPreview ? PAIR_PALETTE[leftIdx % PAIR_PALETTE.length] : undefined;

              return (
                <div
                  key={leftIdx}
                  role="button"
                  tabIndex={0}
                  aria-pressed={isSelected}
                  aria-label={`${columnA} ${leftIdx + 1}: ${leftText}`}
                  onPointerDown={(e) => handleLeftPointerDown(e, leftIdx)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setSelectedLeft((prev) => (prev === leftIdx ? null : leftIdx));
                    }
                  }}
                  className={cn(
                    "relative flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5 sm:gap-2 rounded-xl border p-2.5 sm:p-3 min-h-11 transition touch-pan-y cursor-grab active:cursor-grabbing",
                    focusRing,
                    isDraggingThis || isSelected
                      ? "border-indigo-400 bg-indigo-500/15 ring-1 ring-indigo-400/40"
                      : isMatched
                        ? isPreview
                          ? isCorrect
                            ? "border-emerald-500/50 bg-emerald-500/10"
                            : "border-rose-500/50 bg-rose-500/10"
                          : "border-indigo-500/50 bg-indigo-500/10"
                        : "border-border bg-input hover:border-indigo-500/40 hover:bg-surface-elevated"
                  )}
                >
                  <div className="flex items-start gap-2 min-w-0">
                    <span className="font-semibold text-muted-foreground tabular-nums text-sm">
                      {leftIdx + 1}.
                    </span>
                    <span className="text-xs sm:text-sm text-secondary-foreground break-words">
                      {leftText}
                    </span>
                  </div>

                  {isMatched && (
                    <button
                      type="button"
                      onPointerDown={(e) => e.stopPropagation()}
                      onKeyDown={(e) => e.stopPropagation()}
                      onClick={(e) => handleClear(e, leftIdx)}
                      title={removeMatchLabel}
                      aria-label={`${removeMatchLabel} ${leftIdx + 1}`}
                      className={cn(
                        "shrink-0 self-end sm:self-auto -my-1.5 sm:my-0 min-h-11 min-w-11 -me-1.5 flex items-center justify-center rounded-xl text-xs font-medium text-muted-foreground hover:bg-black/15 dark:hover:bg-white/10 hover:text-foreground cursor-pointer",
                        focusRing
                      )}
                    >
                      ✕
                    </button>
                  )}

                  <span
                    ref={(el) => {
                      if (el) leftDotRefs.current.set(leftIdx, el);
                      else leftDotRefs.current.delete(leftIdx);
                    }}
                    style={!isPreview && isMatched ? { backgroundColor: pairColor, borderColor: pairColor } : undefined}
                    className={`absolute top-1/2 -translate-y-1/2 h-4 w-4 sm:h-3.5 sm:w-3.5 rounded-full border-2 transition z-20 touch-none ${
                      isRTL ? "-left-2" : "-right-2"
                    } ${
                      isDraggingThis || isSelected
                        ? "border-indigo-300 bg-indigo-500 scale-125"
                        : isMatched
                          ? isPreview
                            ? isCorrect
                              ? "border-emerald-300 bg-emerald-500"
                              : "border-rose-300 bg-rose-500"
                            : ""
                          : "border-indigo-400/70 bg-background"
                    }`}
                  />
                </div>
              );
            })}
          </div>

          <div className="flex flex-col justify-between gap-2.5">
            {shuffledRightOrder.map((origIdx, displayIdx) => {
              const rightText = rightItems[origIdx] ?? "";
              const matchedLeftIdx = matchedRightToLeft.get(origIdx);
              const isMatched = matchedLeftIdx !== undefined;
              const isCorrect = isPreview && isMatched && matchedLeftIdx === origIdx;
              const isHovered = dragState?.hoverRightOrigIdx === origIdx;
              const pairColor =
                !isPreview && isMatched
                  ? PAIR_PALETTE[matchedLeftIdx % PAIR_PALETTE.length]
                  : undefined;

              return (
                <div
                  key={origIdx}
                  ref={(el) => {
                    if (el) rightCardRefs.current.set(origIdx, el);
                    else rightCardRefs.current.delete(origIdx);
                  }}
                  role="button"
                  tabIndex={0}
                  aria-label={`${columnB} ${String.fromCharCode(65 + displayIdx)}: ${rightText}`}
                  onClick={() => handleRightClick(origIdx)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      handleRightClick(origIdx);
                    }
                  }}
                  className={cn(
                    "relative flex items-center gap-2 rounded-xl border p-2.5 sm:p-3 min-h-11 transition cursor-pointer",
                    focusRing,
                    isHovered
                      ? "border-indigo-400 bg-indigo-500/20 ring-1 ring-indigo-400/50 scale-[1.01]"
                      : isMatched
                        ? isPreview
                          ? isCorrect
                            ? "border-emerald-500/50 bg-emerald-500/10"
                            : "border-rose-500/50 bg-rose-500/10"
                          : "border-indigo-500/50 bg-indigo-500/10"
                        : selectedLeft !== null
                          ? "border-border bg-input hover:border-indigo-400/60 hover:bg-indigo-500/10"
                          : "border-border bg-input hover:border-border/80"
                  )}
                >
                  <span
                    ref={(el) => {
                      if (el) rightDotRefs.current.set(origIdx, el);
                      else rightDotRefs.current.delete(origIdx);
                    }}
                    style={!isPreview && isMatched ? { backgroundColor: pairColor, borderColor: pairColor } : undefined}
                    className={`absolute top-1/2 -translate-y-1/2 h-4 w-4 sm:h-3.5 sm:w-3.5 rounded-full border-2 transition z-20 touch-none ${
                      isRTL ? "-right-2" : "-left-2"
                    } ${
                      isHovered
                        ? "border-indigo-300 bg-indigo-500 scale-125"
                        : isMatched
                          ? isPreview
                            ? isCorrect
                              ? "border-emerald-300 bg-emerald-500"
                              : "border-rose-300 bg-rose-500"
                            : ""
                          : "border-indigo-400/70 bg-background"
                    }`}
                  />

                  <div className="flex items-start gap-2 min-w-0 ps-1">
                    <span className="font-semibold text-muted-foreground tabular-nums text-sm">
                      {String.fromCharCode(65 + displayIdx)}.
                    </span>
                    <span className="text-xs sm:text-sm text-secondary-foreground break-words">
                      {rightText}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
