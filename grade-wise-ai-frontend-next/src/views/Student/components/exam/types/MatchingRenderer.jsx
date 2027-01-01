"use client";

import useStudentAssessmentStore from "@/features/student-assessment/store.js";
import { alignMatchingRows } from "@/utils/matchingColumns.js";
import { assignMatch, clearMatch, parseSavedMatches } from "@/utils/matchingBoardUtils.js";
import InteractiveMatchingBoard from "@/components/assessments/InteractiveMatchingBoard.jsx";

export default function MatchingRenderer({ question, onAnswer }) {
  const language = useStudentAssessmentStore((s) => s.language) || "en";
  const { leftItems, rightItems: matchedItems, extraItems } = alignMatchingRows(question, language);
  const rightItems = [...matchedItems, ...extraItems];
  const matches = parseSavedMatches(question.answer, leftItems, rightItems);

  const commitMatches = (nextMap) => {
    const pairs = Object.entries(nextMap)
      .map(([lIdx, rIdx]) => [leftItems[Number(lIdx)], rightItems[rIdx]])
      .filter(([l, r]) => l != null && r != null);
    onAnswer(question.id, JSON.stringify(pairs));
  };

  const handleClearLeft = (leftIdx) => {
    const next = clearMatch(matches, leftIdx);
    if (next !== matches) commitMatches(next);
  };

  const handleReset = () => {
    onAnswer(question.id, "[]");
  };

  return (
    <InteractiveMatchingBoard
      leftItems={leftItems}
      rightItems={rightItems}
      language={language}
      matches={matches}
      resetKey={`${question?.id ?? ""}-${language}`}
      onAssignMatch={(leftIdx, rightIdx) => commitMatches(assignMatch(matches, leftIdx, rightIdx))}
      onClearLeft={handleClearLeft}
      onReset={handleReset}
      mode="exam"
      testId="matching-renderer"
    />
  );
}
