"use client";

import { useState } from "react";
import { cn } from "@/lib/cn.js";
import { card, examText, statusTone } from "@/lib/ui.js";
import { findQuestionType } from "@/config/questionTypes/index.js";
import { isRTLLanguage, getExamTranslation } from "@/utils/translations.js";
import { splitBlankRuns } from "@/utils/blankSegments.js";
import { toDisplayText } from "@/utils/displayText.js";
import { getQuestionType } from "@/utils/questionTypes.js";
import FormulaText from "./FormulaText.jsx";
import InlineBlanks from "./InlineBlanks.jsx";
import WordBank from "./WordBank.jsx";
import PreviewAnswer from "./PreviewAnswer.jsx";

function getLocalizedQuestion(question, selectedLanguage) {
  if (!question) return { text: "", options: null };

  if (selectedLanguage && selectedLanguage !== "all" && question.translations?.[selectedLanguage]) {
    const t = question.translations[selectedLanguage];
    return {
      text: t.question_text || question.question_text,
      options: t.options || question.options,
    };
  }

  return {
    text: question.question_text,
    options: question.options,
  };
}

/** Stands where the AI wrote no question, so that nobody takes it for a real one. */
function UnwrittenQuestion({ index }) {
  return (
    <p className={cn("rounded-xl border border-dashed px-4 py-5 text-sm font-medium sm:px-6", statusTone.warning)}>
      Question {index + 1} could not be written.
    </p>
  );
}

export default function QuestionCard({ question, ...props }) {
  return question.is_placeholder ? <UnwrittenQuestion {...props} /> : <WrittenQuestion question={question} {...props} />;
}

function WrittenQuestion({ question, index, selectedLanguage }) {
  const { text: questionText, options: questionOptions } = getLocalizedQuestion(question, selectedLanguage);
  const questionType = getQuestionType(question);
  const dir = isRTLLanguage(selectedLanguage) ? "rtl" : "ltr";
  const lang = selectedLanguage && selectedLanguage !== "all" ? selectedLanguage : "en";

  const [blankAnswers, setBlankAnswers] = useState({});

  const rawQuestionStr = toDisplayText(questionText);
  const { runs: blankRuns, blankCount } = findQuestionType(questionType)?.hasBlanksInText
    ? splitBlankRuns(rawQuestionStr)
    : { runs: [], blankCount: 0 };
  const words = blankCount > 0 && Array.isArray(questionOptions) ? questionOptions : [];

  return (
    <div
      lang={selectedLanguage === "all" ? undefined : selectedLanguage}
      className={cn(card, "@container", "p-4", "sm:p-6", "hover:border-primary/30", "transition", "duration-200", "animate-slide-in-up", "[content-visibility:auto] [contain-intrinsic-size:1px_180px]")}
      style={{ animationDelay: `${index * 0.1}s` }}
    >
      <div className="min-w-0">
        {blankCount > 0 ? (
          <div
            dir={dir}
            className={cn("text-base sm:text-lg font-semibold text-foreground mb-4 break-words leading-loose text-start", examText)}
          >
            <InlineBlanks
              runs={blankRuns}
              values={blankAnswers}
              words={words}
              label={getExamTranslation(lang, "missingWord")}
              onChange={(blankIdx, value) => setBlankAnswers((prev) => ({ ...prev, [blankIdx]: value }))}
              inputClassName="text-base sm:text-lg"
            />
            {words.length > 0 && (
              <WordBank words={words} values={Object.values(blankAnswers)} label={getExamTranslation(lang, "wordBank")} />
            )}
          </div>
        ) : (
          <p dir={dir} className={cn("text-base sm:text-lg font-semibold text-foreground mb-4 break-words leading-relaxed whitespace-pre-line text-start", examText)}>
            <FormulaText text={rawQuestionStr} />
          </p>
        )}

        {blankCount === 0 && (
          <PreviewAnswer
            type={questionType}
            question={question}
            options={questionOptions}
            index={index}
            selectedLanguage={selectedLanguage}
            lang={lang}
            dir={dir}
          />
        )}
      </div>
    </div>
  );
}
