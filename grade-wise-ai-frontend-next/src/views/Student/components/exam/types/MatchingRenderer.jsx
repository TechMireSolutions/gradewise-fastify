"use client";

import useStudentAssessmentStore from "@/features/student-assessment/store.js";
import { alignMatchingRows } from "@/utils/matchingColumns.js";
import { parseSavedMatches } from "@/utils/matchingBoardUtils.js";
import InteractiveMatchingBoard from "@/components/assessments/InteractiveMatchingBoard.jsx";

export default function MatchingRenderer({ question, onAnswer }) {
  const language = useStudentAssessmentStore((s) => s.language) || "en";
  const { leftItems, rightItems } = alignMatchingRows(question, language);
  const matches = parseSavedMatches(question.answer, leftItems, rightItems);

  const commitMatches = (nextMap) => {
    const pairs = Object.entries(nextMap)
      .map(([lIdx, rIdx]) => [leftItems[Number(lIdx)], rightItems[rIdx]])
      .filter(([l, r]) => l != null && r != null);
    onAnswer(question.id, JSON.stringify(pairs));
  };

  const handleAssignMatch = (leftIdx, rightOrigIdx) => {
    const next = { ...matches };
    for (const [k, v] of Object.entries(next)) {
      if (v === rightOrigIdx && Number(k) !== leftIdx) {
        delete next[k];
      }
    }
    next[leftIdx] = rightOrigIdx;
    commitMatches(next);
  };

  const handleClearLeft = (leftIdx) => {
    if (!(leftIdx in matches)) return;
    const next = { ...matches };
    delete next[leftIdx];
    commitMatches(next);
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
      onAssignMatch={handleAssignMatch}
      onClearLeft={handleClearLeft}
      onReset={handleReset}
      mode="exam"
      testId="matching-renderer"
    />
  );
}
