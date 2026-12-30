"use client";

import { useEffect, useState } from "react";
import { alignMatchingRows } from "@/utils/matchingColumns.js";
import InteractiveMatchingBoard from "./InteractiveMatchingBoard.jsx";

/**
 * Interactive matching preview: users can drag from any Column A item (or its
 * connector dot) to a Column B item—or click A then B—to draw connecting lines.
 */
export default function MatchingPreview({ question, selectedLanguage = "en" }) {
  const { leftItems, rightItems } = alignMatchingRows(question, selectedLanguage);
  const [matches, setMatches] = useState({});

  const resetKey = `${question?.id ?? ""}-${selectedLanguage}-${leftItems.join("|")}`;
  useEffect(() => {
    setMatches({});
  }, [resetKey]);

  const handleAssignMatch = (leftIdx, rightOrigIdx) => {
    setMatches((prev) => {
      const next = { ...prev };
      for (const [k, v] of Object.entries(next)) {
        if (v === rightOrigIdx && Number(k) !== leftIdx) {
          delete next[k];
        }
      }
      next[leftIdx] = rightOrigIdx;
      return next;
    });
  };

  const handleClearLeft = (leftIdx) => {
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
  };

  const handleReset = () => {
    setMatches({});
  };

  return (
    <InteractiveMatchingBoard
      leftItems={leftItems}
      rightItems={rightItems}
      language={selectedLanguage}
      matches={matches}
      resetKey={resetKey}
      onAssignMatch={handleAssignMatch}
      onClearLeft={handleClearLeft}
      onReset={handleReset}
      onShowAnswers={handleShowAnswers}
      mode="preview"
      testId="matching-preview"
    />
  );
}
