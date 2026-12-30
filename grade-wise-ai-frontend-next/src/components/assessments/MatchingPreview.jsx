"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { getExamTranslation, isRTLLanguage } from "@/utils/translations.js";
import { alignMatchingRows } from "@/utils/matchingColumns.js";

const PAIR_PALETTE = [
  "#818cf8", // indigo-400
  "#a78bfa", // violet-400
  "#38bdf8", // sky-400
  "#2dd4bf", // teal-400
  "#f472b6", // pink-400
  "#fbbf24", // amber-400
];

/**
 * Deterministic shuffle so Column B isn't trivially aligned with Column A
 * on every row, while remaining hydration-safe across renders.
 */
function deterministicShuffleIndices(items) {
  const n = items.length;
  const indices = Array.from({ length: n }, (_, i) => i);
  if (n <= 1) return indices;

  let seed = 0;
  for (const item of items) {
    for (let i = 0; i < item.length; i++) {
      seed = (seed * 31 + item.charCodeAt(i)) >>> 0;
    }
  }

  for (let i = n - 1; i > 0; i--) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const j = seed % (i + 1);
    [indices[i], indices[j]] = [indices[j], indices[i]];
  }

  // Avoid leaving every single item in its original aligned slot when n >= 2.
  if (indices.every((val, idx) => val === idx)) {
    [indices[0], indices[1]] = [indices[1], indices[0]];
  }
  return indices;
}

function buildBezierPath(x1, y1, x2, y2) {
  const dx = Math.abs(x2 - x1);
  const curve = Math.max(40, dx * 0.48);
  const dir = x2 >= x1 ? 1 : -1;
  return `M ${x1} ${y1} C ${x1 + curve * dir} ${y1}, ${x2 - curve * dir} ${y2}, ${x2} ${y2}`;
}

function getRelativePoint(board, el) {
  if (!board || !el) return null;
  const bRect = board.getBoundingClientRect();
  const eRect = el.getBoundingClientRect();
  return {
    x: eRect.left - bRect.left + eRect.width / 2,
    y: eRect.top - bRect.top + eRect.height / 2,
  };
}

function computeLineCoords(board, matches, leftDots, rightDots) {
  const next = [];
  for (const [leftStr, rightOrigIdx] of Object.entries(matches)) {
    const leftIdx = Number(leftStr);
    const p1 = getRelativePoint(board, leftDots.get(leftIdx));
    const p2 = getRelativePoint(board, rightDots.get(rightOrigIdx));
    if (p1 && p2) {
      next.push({
        leftIdx,
        rightOrigIdx,
        x1: p1.x,
        y1: p1.y,
        x2: p2.x,
        y2: p2.y,
        isCorrect: leftIdx === rightOrigIdx,
      });
    }
  }
  return next;
}

/**
 * Interactive matching preview: users can drag from any Column A item (or its
 * connector dot) to a Column B item—or click A then B—to draw connecting lines.
 */
export default function MatchingPreview({ question, selectedLanguage = "en" }) {
  const { leftItems, rightItems } = alignMatchingRows(question, selectedLanguage);
  const isRTL = isRTLLanguage(selectedLanguage);
  const columnA = getExamTranslation(selectedLanguage, "columnA");
  const columnB = getExamTranslation(selectedLanguage, "columnB");
  const unavailableMsg = getExamTranslation(selectedLanguage, "matchingUnavailable");

  // Map each Column B display slot to its original aligned index (where rightItems[origIdx] matches leftItems[origIdx]).
  const shuffledRightOrder = deterministicShuffleIndices(rightItems);

  // Matches stored as { [leftIndex]: originalRightIndex }
  const [matches, setMatches] = useState({});
  const [selectedLeft, setSelectedLeft] = useState(null);
  const [dragState, setDragState] = useState(null); // { leftIdx, startX, startY, currX, currY, hoverRightOrigIdx }
  const [lineCoords, setLineCoords] = useState([]);

  const boardRef = useRef(null);
  const leftDotRefs = useRef(new Map());
  const rightDotRefs = useRef(new Map());
  const rightCardRefs = useRef(new Map());

  // Reset drawn lines when the question or language changes.
  const questionKey = `${question?.id ?? ""}-${selectedLanguage}-${leftItems.join("|")}`;
  useEffect(() => {
    setMatches({});
    setSelectedLeft(null);
    setDragState(null);
  }, [questionKey]);

  useLayoutEffect(() => {
    setLineCoords(
      computeLineCoords(boardRef.current, matches, leftDotRefs.current, rightDotRefs.current)
    );
  }, [matches, questionKey]);

  useEffect(() => {
    const board = boardRef.current;
    if (!board || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => {
      setLineCoords(
        computeLineCoords(boardRef.current, matches, leftDotRefs.current, rightDotRefs.current)
      );
    });
    observer.observe(board);
    return () => observer.disconnect();
  }, [matches, questionKey]);

  const assignMatch = (leftIdx, rightOrigIdx) => {
    setMatches((prev) => {
      const next = { ...prev };
      // Enforce 1-to-1 matching: clear any other left item pointing to this right item.
      for (const [k, v] of Object.entries(next)) {
        if (v === rightOrigIdx && Number(k) !== leftIdx) {
          delete next[k];
        }
      }
      next[leftIdx] = rightOrigIdx;
      return next;
    });
  };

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

  // Global pointer tracking while dragging a line from Column A.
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
        assignMatch(dragState.leftIdx, targetRight);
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
      assignMatch(selectedLeft, rightOrigIdx);
      setSelectedLeft(null);
    }
  };

  const handleClearLeft = (e, leftIdx) => {
    e.stopPropagation();
    setMatches((prev) => {
      if (!(leftIdx in prev)) return prev;
      const next = { ...prev };
      delete next[leftIdx];
      return next;
    });
  };

  const handleShowAnswers = () => {
    const allCorrect = {};
    leftItems.forEach((_, idx) => {
      allCorrect[idx] = idx;
    });
    setMatches(allCorrect);
    setSelectedLeft(null);
  };

  const handleReset = () => {
    setMatches({});
    setSelectedLeft(null);
  };

  if (leftItems.length === 0 && rightItems.length === 0) {
    return <p className="text-sm text-muted-foreground text-pretty">{unavailableMsg}</p>;
  }

  const matchedCount = Object.keys(matches).length;
  const correctCount = Object.entries(matches).filter(
    ([l, r]) => Number(l) === r
  ).length;

  const matchedRightToLeft = new Map(
    Object.entries(matches).map(([l, r]) => [r, Number(l)])
  );

  return (
    <div dir={isRTL ? "rtl" : "ltr"} className="space-y-3" data-testid="matching-preview">
      {/* Controls & status bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1">
        <p className="text-xs text-muted-foreground">
          Drag from a Column A item to its match in Column B (or click A then B)
        </p>
        <div className="flex items-center gap-2">
          {matchedCount > 0 && (
            <span className="rounded-lg border border-border bg-input px-2.5 py-1 text-xs font-medium text-secondary-foreground tabular-nums">
              {correctCount}/{leftItems.length} correct
            </span>
          )}
          <button
            type="button"
            onClick={handleShowAnswers}
            className="rounded-lg border border-indigo-500/30 bg-indigo-500/10 px-2.5 py-1 text-xs font-medium text-indigo-300 hover:bg-indigo-500/20 transition cursor-pointer"
          >
            Show Answers
          </button>
          {matchedCount > 0 && (
            <button
              type="button"
              onClick={handleReset}
              className="rounded-lg border border-border bg-input px-2.5 py-1 text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-surface-elevated transition cursor-pointer"
            >
              Reset
            </button>
          )}
        </div>
      </div>

      {/* Column Headers */}
      <div className="grid grid-cols-[minmax(0,42%)_minmax(0,1fr)] sm:grid-cols-[minmax(0,38%)_minmax(0,1fr)] gap-5 sm:gap-12 md:gap-16 px-1">
        <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground text-start">
          {columnA}
        </p>
        <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground text-start">
          {columnB}
        </p>
      </div>

      {/* Interactive Matching Board with SVG Line Overlay */}
      <div ref={boardRef} className="relative select-none">
        <svg
          className="pointer-events-none absolute inset-0 h-full w-full overflow-visible z-10"
          aria-hidden="true"
        >
          {lineCoords.map((line) => {
            const color = line.isCorrect ? "#22c55e" : "#ef4444";
            return (
              <g key={line.leftIdx}>
                <path
                  d={buildBezierPath(line.x1, line.y1, line.x2, line.y2)}
                  fill="none"
                  stroke={color}
                  strokeWidth={2.75}
                  strokeLinecap="round"
                  opacity={0.9}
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

        <div className="grid grid-cols-[minmax(0,42%)_minmax(0,1fr)] sm:grid-cols-[minmax(0,38%)_minmax(0,1fr)] gap-5 sm:gap-12 md:gap-16 items-stretch">
          {/* Column A */}
          <div className="flex flex-col justify-between gap-2.5">
            {leftItems.map((leftText, leftIdx) => {
              const matchedRight = matches[leftIdx];
              const isMatched = matchedRight !== undefined;
              const isCorrect = isMatched && matchedRight === leftIdx;
              const isSelected = selectedLeft === leftIdx;
              const isDraggingThis = dragState?.leftIdx === leftIdx;

              return (
                <div
                  key={leftIdx}
                  onPointerDown={(e) => handleLeftPointerDown(e, leftIdx)}
                  className={`relative flex items-center justify-between gap-2 rounded-xl border p-2.5 sm:p-3 transition touch-pan-y cursor-grab active:cursor-grabbing ${
                    isDraggingThis || isSelected
                      ? "border-indigo-400 bg-indigo-500/15 ring-1 ring-indigo-400/40"
                      : isMatched
                        ? isCorrect
                          ? "border-emerald-500/50 bg-emerald-500/10"
                          : "border-rose-500/50 bg-rose-500/10"
                        : "border-border bg-input hover:border-indigo-500/40 hover:bg-surface-elevated"
                  }`}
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
                      onClick={(e) => handleClearLeft(e, leftIdx)}
                      title="Remove match"
                      className="shrink-0 rounded-md px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground hover:bg-black/20 hover:text-foreground cursor-pointer"
                    >
                      ✕
                    </button>
                  )}

                  {/* Connector dot on the inner edge */}
                  <span
                    ref={(el) => {
                      if (el) leftDotRefs.current.set(leftIdx, el);
                      else leftDotRefs.current.delete(leftIdx);
                    }}
                    className={`absolute top-1/2 -translate-y-1/2 h-4 w-4 sm:h-3.5 sm:w-3.5 rounded-full border-2 transition z-20 touch-none ${
                      isRTL ? "-left-2" : "-right-2"
                    } ${
                      isDraggingThis || isSelected
                        ? "border-indigo-300 bg-indigo-500 scale-125"
                        : isMatched
                          ? isCorrect
                            ? "border-emerald-300 bg-emerald-500"
                            : "border-rose-300 bg-rose-500"
                          : "border-indigo-400/70 bg-background"
                    }`}
                  />
                </div>
              );
            })}
          </div>

          {/* Column B */}
          <div className="flex flex-col justify-between gap-2.5">
            {shuffledRightOrder.map((origIdx, displayIdx) => {
              const rightText = rightItems[origIdx] ?? "";
              const matchedLeftIdx = matchedRightToLeft.get(origIdx);
              const isMatched = matchedLeftIdx !== undefined;
              const isCorrect = isMatched && matchedLeftIdx === origIdx;
              const isHovered = dragState?.hoverRightOrigIdx === origIdx;

              return (
                <div
                  key={origIdx}
                  ref={(el) => {
                    if (el) rightCardRefs.current.set(origIdx, el);
                    else rightCardRefs.current.delete(origIdx);
                  }}
                  onClick={() => handleRightClick(origIdx)}
                  className={`relative flex items-center gap-2 rounded-xl border p-2.5 sm:p-3 transition cursor-pointer ${
                    isHovered
                      ? "border-indigo-400 bg-indigo-500/20 ring-1 ring-indigo-400/50 scale-[1.01]"
                      : isMatched
                        ? isCorrect
                          ? "border-emerald-500/50 bg-emerald-500/10"
                          : "border-rose-500/50 bg-rose-500/10"
                        : selectedLeft !== null
                          ? "border-border bg-input hover:border-indigo-400/60 hover:bg-indigo-500/10"
                          : "border-border bg-input hover:border-border/80"
                  }`}
                >
                  {/* Connector dot on the inner edge */}
                  <span
                    ref={(el) => {
                      if (el) rightDotRefs.current.set(origIdx, el);
                      else rightDotRefs.current.delete(origIdx);
                    }}
                    className={`absolute top-1/2 -translate-y-1/2 h-4 w-4 sm:h-3.5 sm:w-3.5 rounded-full border-2 transition z-20 touch-none ${
                      isRTL ? "-right-2" : "-left-2"
                    } ${
                      isHovered
                        ? "border-indigo-300 bg-indigo-500 scale-125"
                        : isMatched
                          ? isCorrect
                            ? "border-emerald-300 bg-emerald-500"
                            : "border-rose-300 bg-rose-500"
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
