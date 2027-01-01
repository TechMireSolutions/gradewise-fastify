"use client";

import { useEffect, useState } from "react";
import { alignMatchingRows } from "@/utils/matchingColumns.js";
import InteractiveMatchingBoard from "./InteractiveMatchingBoard.jsx";
import { assignMatch, clearMatch } from "@/utils/matchingBoardUtils.js";

/**
 * Interactive matching preview: users can drag from any Column A item (or its
 * connector dot) to a Column B item—or click A then B—to draw connecting lines.
 */
export default function MatchingPreview({ question, selectedLanguage = "en" }) {
  const { leftItems, rightItems: matchedItems, extraItems } = alignMatchingRows(question, selectedLanguage);
  const rightItems = [...matchedItems, ...extraItems];
  const [matches, setMatches] = useState({});

  const resetKey = `${question?.id ?? ""}-${selectedLanguage}-${leftItems.join("|")}`;
  useEffect(() => {
    setMatches({});
  }, [resetKey]);

  const handleShowAnswers = () => {
    setMatches(Object.fromEntries(leftItems.map((_, idx) => [idx, idx])));
  };

  return (
    <InteractiveMatchingBoard
      leftItems={leftItems}
      rightItems={rightItems}
      language={selectedLanguage}
      matches={matches}
      resetKey={resetKey}
      onAssignMatch={(leftIdx, rightIdx) => setMatches((prev) => assignMatch(prev, leftIdx, rightIdx))}
      onClearLeft={(leftIdx) => setMatches((prev) => clearMatch(prev, leftIdx))}
      onReset={() => setMatches({})}
      onShowAnswers={handleShowAnswers}
      mode="preview"
      testId="matching-preview"
    />
  );
}
