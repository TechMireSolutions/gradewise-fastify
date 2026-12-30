import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { computeLineCoords, getRelativePoint } from "@/utils/matchingBoardUtils.js";

/** A ref callback that keeps each rendered element in `mapRef` under `key`. */
const registerIn = (mapRef) => (key) => (element) => {
  if (element) mapRef.current.set(key, element);
  else mapRef.current.delete(key);
};

/** Selection, dragging and line positions of the matching board. */
export default function useMatchingBoard({
  matches,
  resetKey,
  isPreview,
  onAssignMatch,
  onReset,
  onShowAnswers,
}) {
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

  const measureLines = () =>
    setLineCoords(
      computeLineCoords(boardRef.current, matches, leftDotRefs.current, rightDotRefs.current, isPreview)
    );

  useLayoutEffect(() => {
    measureLines();

    const board = boardRef.current;
    if (!board || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measureLines);
    observer.observe(board);
    return () => observer.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- matchesKey stands for matches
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

  const toggleLeft = (leftIdx) => setSelectedLeft((prev) => (prev === leftIdx ? null : leftIdx));

  return {
    boardRef,
    measureLines,
    registerLeftDot: registerIn(leftDotRefs),
    registerRightDot: registerIn(rightDotRefs),
    registerRightCard: registerIn(rightCardRefs),
    selectedLeft,
    dragState,
    lineCoords,
    toggleLeft,
    handleLeftPointerDown,
    handleRightClick,
    handleResetClick,
    handleShowAnswersClick,
  };
}
