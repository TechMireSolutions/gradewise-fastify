"use client";

import { useState } from "react";
import { cn } from "@/lib/cn.js";
import { card, examText, examInputSmall, examTextSmall, focusRing, statusTone } from "@/lib/ui.js";
import { Input, Label, Textarea } from "@/components/ui";
import { isRTLLanguage, getExamTranslation } from "@/utils/translations.js";
import { splitBlankRuns } from "@/utils/blankSegments.js";
import { normalizeQuestionOptionEntries } from "@/utils/parseQuestionOptions.js";
import { getQuestionType } from "@/utils/questionTypes.js";
import FormulaText from "./FormulaText.jsx";
import InlineBlanks from "./InlineBlanks.jsx";
import MatchingPreview from "./MatchingPreview.jsx";

// Question fields (text / options) may arrive as plain strings or as objects
// (e.g. { text, is_correct }). Coerce any value into something React can render
// so the view never crashes on unexpected AI output.
function displayText(value) {
  if (value == null) return "";
  if (typeof value === "string" || typeof value === "number") return String(value);
  if (typeof value === "object") {
    const candidate =
      value.text ?? value.label ?? value.value ?? value.option ?? value.answer ?? value.content;
    if (typeof candidate === "string" || typeof candidate === "number") return String(candidate);
    const firstPrimitive = Object.values(value).find(
      (v) => typeof v === "string" || typeof v === "number"
    );
    if (firstPrimitive != null) return String(firstPrimitive);
    return JSON.stringify(value);
  }
  return String(value);
}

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

function PreviewOption({ optionKey, selected, onSelect, className, children }) {
  return (
    <button
      type="button"
      onClick={() => onSelect(optionKey)}
      aria-pressed={selected}
      className={cn(
        "group w-full flex items-center gap-3 p-3 rounded-lg border transition duration-150 cursor-pointer text-start",
        focusRing,
        selected
          ? "bg-primary/10 border-primary/60"
          : "bg-input border-border hover:bg-surface-elevated hover:border-primary/30"
      )}
    >
      <span
        className={cn(
          "w-8 h-8 border-2 rounded-full flex items-center justify-center font-semibold flex-shrink-0 transition",
          selected
            ? "border-primary bg-primary text-primary-foreground"
            : "border-border group-hover:border-primary/50 text-secondary-foreground"
        )}
      >
        {optionKey}
      </span>
      <span className={cn("text-secondary-foreground", examText, className)}>{children}</span>
    </button>
  );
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

  const [previewAnswer, setPreviewAnswer] = useState("");
  const [blankAnswers, setBlankAnswers] = useState({});

  const trueLabel = getExamTranslation(lang, "trueVal");
  const falseLabel = getExamTranslation(lang, "falseVal");
  const yourAnswerLabel = getExamTranslation(lang, "yourAnswer");
  const shortAnswerPlaceholder = getExamTranslation(lang, "placeholder");
  const missingWordLabel = getExamTranslation(lang, "missingWord");
  const missingWordPlaceholder = getExamTranslation(lang, "missingWordPlaceholder");

  const isFillInBlank = questionType === "fill_in_the_blank";

  const optionEntries = normalizeQuestionOptionEntries(questionOptions);
  const rawQuestionStr = displayText(questionText);
  const { runs: blankRuns, blankCount } = isFillInBlank
    ? splitBlankRuns(rawQuestionStr)
    : { runs: [], blankCount: 0 };

  return (
    <div
      lang={selectedLanguage === "all" ? undefined : selectedLanguage}
      className={cn(card, "@container", "p-4", "sm:p-6", "hover:border-primary/30", "transition", "duration-200", "animate-slide-in-up", "[content-visibility:auto] [contain-intrinsic-size:1px_180px]")}
      style={{ animationDelay: `${index * 0.1}s` }}
    >
      <div className="min-w-0">
        {isFillInBlank && blankCount > 0 ? (
          <div
            dir={dir}
            className={cn("text-base sm:text-lg font-semibold text-foreground mb-4 break-words leading-loose text-start", examText)}
          >
            <InlineBlanks
              runs={blankRuns}
              values={blankAnswers}
              label={missingWordLabel}
              onChange={(blankIdx, value) => setBlankAnswers((prev) => ({ ...prev, [blankIdx]: value }))}
              inputClassName="text-base sm:text-lg"
            />
          </div>
        ) : (
          <p dir={dir} className={cn("text-base sm:text-lg font-semibold text-foreground mb-4 break-words leading-relaxed whitespace-pre-line text-start", examText)}>
            <FormulaText text={rawQuestionStr} />
          </p>
        )}

        {/* Options / Answer Input Display */}
        {questionType === "matching" ? (
          <MatchingPreview question={question} selectedLanguage={selectedLanguage} />
        ) : questionType === "true_false" ? (
          <div className="space-y-3" dir={dir}>
            {[
              ["T", trueLabel],
              ["F", falseLabel],
            ].map(([key, label]) => (
              <PreviewOption
                key={key}
                optionKey={key}
                selected={previewAnswer === key}
                onSelect={setPreviewAnswer}
                className="font-medium"
              >
                {label}
              </PreviewOption>
            ))}
          </div>
        ) : questionType === "short_answer" ? (
          <div dir={dir} className="space-y-1.5">
            <Label htmlFor={`preview-short-answer-${index}`}>{yourAnswerLabel}</Label>
            <Textarea
              id={`preview-short-answer-${index}`}
              value={previewAnswer}
              onChange={(e) => setPreviewAnswer(e.target.value)}
              placeholder={shortAnswerPlaceholder}
              rows={4}
              className={examTextSmall}
            />
          </div>
        ) : isFillInBlank ? (
          blankCount === 0 ? (
            <div dir={dir} className="space-y-1.5">
              <Label htmlFor={`preview-fill-blank-${index}`}>{missingWordLabel}</Label>
              <Input
                id={`preview-fill-blank-${index}`}
                type="text"
                hasIcon={false}
                className={examInputSmall}
                value={previewAnswer}
                onChange={(e) => setPreviewAnswer(e.target.value)}
                placeholder={missingWordPlaceholder}
              />
            </div>
          ) : null
        ) : optionEntries.length > 0 ? (
          <div className="space-y-2" dir={dir}>
            {optionEntries.map(([key, text]) => (
              <PreviewOption
                key={key}
                optionKey={key}
                selected={previewAnswer === key}
                onSelect={setPreviewAnswer}
                className="break-words whitespace-pre-line"
              >
                <FormulaText text={displayText(text)} />
              </PreviewOption>
            ))}
          </div>
        ) : null}
      </div>
    </div>
  );
}
