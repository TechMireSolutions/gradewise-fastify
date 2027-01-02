"use client";

import { cn } from "@/lib/cn.js";
import { choice, choiceOff, choiceOn, examText, focusRing } from "@/lib/ui.js";
import ChoiceMark from "@/components/assessments/ChoiceMark.jsx";
import useStudentAssessmentStore from "@/features/student-assessment/store.js";
import { getExamTranslation } from "@/utils/translations.js";

export default function TrueFalseRenderer({ question, onAnswer }) {
  const language = useStudentAssessmentStore((s) => s.language) || "en";

  return (
    <div className="grid grid-cols-2 gap-2.5">
      {[true, false].map((val) => {
        const isSelected = question.answer === val;
        return (
          <button
            key={val.toString()}
            type="button"
            onClick={() => onAnswer(question.id, val)}
            className={cn(choice, isSelected ? choiceOn : choiceOff, focusRing)}
            aria-pressed={isSelected}
          >
            <ChoiceMark isOn={isSelected} />
            <span className={examText}>{getExamTranslation(language, val ? "trueVal" : "falseVal")}</span>
          </button>
        );
      })}
    </div>
  );
}
