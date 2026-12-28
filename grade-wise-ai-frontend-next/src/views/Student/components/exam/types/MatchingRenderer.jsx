"use client";

import { Select } from "@/components/ui";
import useStudentAssessmentStore from "@/features/student-assessment/store.js";
import { getExamTranslation } from "@/utils/translations.js";
import { extractMatchingColumns } from "@/utils/matchingColumns.js";

export default function MatchingRenderer({ question, onAnswer }) {
  const language = useStudentAssessmentStore((s) => s.language) || "en";
  const unavailableMsg = getExamTranslation(language, "matchingUnavailable");
  const selectMatchMsg = getExamTranslation(language, "selectMatch");

  const { leftItems, rightItems } = extractMatchingColumns(question, language);

  if (leftItems.length === 0 || rightItems.length === 0) {
    return <p className="text-muted-foreground text-sm">{unavailableMsg}</p>;
  }

  let selectedPairs = [];
  try {
    const parsed = JSON.parse(question.answer || "[]");
    if (Array.isArray(parsed)) selectedPairs = parsed;
  } catch {
    selectedPairs = [];
  }

  const handleMatchChange = (left, right) => {
    const others = selectedPairs.filter(([, r]) => r !== right || r === "");
    const next = [...others.filter(([l]) => l !== left), [left, right]];
    onAnswer(question.id, JSON.stringify(next));
  };

  return (
    <div className="space-y-4">
      {leftItems.map((left, i) => {
        const pair = selectedPairs.find(([l]) => l === left);
        return (
          <div
            key={i}
            className="flex flex-col @sm:flex-row @sm:items-center gap-3 p-3 bg-input rounded-xl border border-border"
          >
            <span className="font-semibold text-secondary-foreground @sm:w-[35%] @sm:shrink-0 break-words">
              {left}
            </span>
            <div className="@sm:flex-1 min-w-0">
              <Select
                value={pair ? pair[1] : ""}
                onChange={(e) => handleMatchChange(left, e.target.value)}
                aria-label={`Match for ${left}`}
              >
                <option value="">{selectMatchMsg}</option>
                {rightItems.map((r, ri) => (
                  <option key={ri} value={r}>
                    {r}
                  </option>
                ))}
              </Select>
            </div>
          </div>
        );
      })}
    </div>
  );
}
