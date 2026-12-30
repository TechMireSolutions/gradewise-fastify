"use client";

import { cn } from "@/lib/cn.js";
import { card, panel } from "@/lib/ui.js";
import useStudentAssessmentStore from "@/features/student-assessment/store.js";
import { getExamTranslation, isRTLLanguage } from "@/utils/translations.js";
import { splitBlankSegments, parseBlankValues } from "@/utils/blankSegments.js";
import MultipleChoiceRenderer from "./types/MultipleChoiceRenderer.jsx";
import TrueFalseRenderer from "./types/TrueFalseRenderer.jsx";
import ShortAnswerRenderer from "./types/ShortAnswerRenderer.jsx";
import FillInBlankRenderer from "./types/FillInBlankRenderer.jsx";
import MatchingRenderer from "./types/MatchingRenderer.jsx";

export default function ExamQuestionCard({
  question,
  onAnswer,
}) {
  const language = useStudentAssessmentStore((s) => s.language) || "en";
  if (!question) return null;

  const isRTL = isRTLLanguage(language);
  const missingWordLabel = getExamTranslation(language, "missingWord");

  const rawText = question.question_text || question.questionText || "";
  const rawType = (question.question_type || question.questionType || "multiple_choice").toLowerCase();

  const isFillInBlank =
    rawType === "fill_in_the_blank" ||
    rawType === "fill-in-the-blank" ||
    rawType === "fill_in_blank" ||
    rawType === "fill-in-blank";

  const { parts: blankParts, blankCount } = isFillInBlank
    ? splitBlankSegments(rawText)
    : { parts: [rawText], blankCount: 0 };
  const blankValues = isFillInBlank && blankCount > 0 ? parseBlankValues(question.answer, blankCount) : [];

  const handleInlineBlankChange = (blankIdx, val) => {
    if (blankCount <= 1) {
      onAnswer(question.id, val);
      return;
    }
    const next = [...blankValues];
    next[blankIdx] = val;
    onAnswer(question.id, JSON.stringify(next));
  };

  return (
    <div dir={isRTL ? "rtl" : "ltr"} className={cn(card, "@container p-4 sm:p-8 space-y-5 sm:space-y-6 shadow-2xl")}>
      <div className={cn(panel, "text-center px-3 py-5 sm:px-5 sm:py-6")}>
        {isFillInBlank && blankCount > 0 ? (
          <div className="text-lg sm:text-xl font-semibold text-foreground leading-loose text-balance">
            {blankParts.map((part, partIdx) => {
              if (partIdx % 2 === 1) {
                const blankIdx = (partIdx - 1) / 2;
                const val = blankValues[blankIdx] ?? "";
                return (
                  <input
                    key={partIdx}
                    type="text"
                    autoComplete="off"
                    value={val}
                    onChange={(e) => handleInlineBlankChange(blankIdx, e.target.value)}
                    placeholder="________________"
                    aria-label={`${missingWordLabel} ${blankIdx + 1}`}
                    style={{ width: `${Math.max(16, Math.min(30, val.length + 4))}ch` }}
                    className="mx-1.5 inline-block max-w-full min-h-11 border-0 border-b-2 border-indigo-600/80 dark:border-indigo-400/80 bg-transparent px-2 py-1.5 text-center text-lg sm:text-xl font-semibold text-indigo-700 dark:text-indigo-300 placeholder:text-muted-foreground/75 placeholder:tracking-widest focus:border-indigo-600 dark:focus:border-indigo-300 focus:outline-none align-baseline transition"
                  />
                );
              }
              return (
                <span key={partIdx} className="whitespace-pre-line">
                  {part}
                </span>
              );
            })}
          </div>
        ) : (
          <p className="text-lg sm:text-xl font-semibold text-foreground leading-relaxed text-balance whitespace-pre-line">
            {rawText || "No Question Text Found"}
          </p>
        )}
      </div>

      {(rawType === "multiple_choice" || rawType === "multiple-choice") && (
        <MultipleChoiceRenderer question={question} onAnswer={onAnswer} />
      )}

      {(rawType === "true_false" || rawType === "true-false") && (
        <TrueFalseRenderer question={question} onAnswer={onAnswer} />
      )}

      {(rawType === "short_answer" || rawType === "short-answer" || rawType === "essay" || rawType === "long_answer") && (
        <ShortAnswerRenderer question={question} onAnswer={onAnswer} />
      )}

      {isFillInBlank && blankCount === 0 && (
        <FillInBlankRenderer question={question} onAnswer={onAnswer} />
      )}

      {rawType === "matching" && (
        <MatchingRenderer question={question} onAnswer={onAnswer} />
      )}
    </div>
  );
}
