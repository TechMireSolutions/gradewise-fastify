"use client";

import { useState } from "react";
import { cn } from "@/lib/cn.js";
import { card } from "@/lib/ui.js";
import { Input, Label, Textarea } from "@/components/ui";
import { isRTLLanguage, getExamTranslation } from "@/utils/translations.js";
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

function normalizeOptions(rawOptions) {
  let parsed = rawOptions;
  if (typeof parsed === "string") {
    try {
      parsed = JSON.parse(parsed);
    } catch {
      return [];
    }
  }
  if (!parsed) return [];
  if (Array.isArray(parsed)) {
    return parsed.map((text, i) => [String.fromCharCode(65 + i), text]);
  }
  if (typeof parsed === "object") {
    return Object.entries(parsed).map(([key, text], i) => [
      /^\d+$/.test(key) ? String.fromCharCode(65 + i) : key,
      text,
    ]);
  }
  return [];
}

const BLANK_PATTERN = /(_{2,}|\[blank\]|\{\{blank\}\})/gi;

function splitBlankSegments(text) {
  if (!text) return { parts: [""], blankCount: 0 };
  const parts = String(text).split(BLANK_PATTERN);
  let blankCount = 0;
  for (let i = 1; i < parts.length; i += 2) {
    blankCount += 1;
  }
  return { parts, blankCount };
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

function QuestionCard({ question, index, selectedLanguage }) {
  const { text: questionText, options: questionOptions } = getLocalizedQuestion(question, selectedLanguage);
  const rawType = (question?.question_type || question?.questionType || "").toLowerCase();
  const isRTL = isRTLLanguage(selectedLanguage);
  const lang = selectedLanguage && selectedLanguage !== "all" ? selectedLanguage : "en";

  const [previewAnswer, setPreviewAnswer] = useState("");
  const [blankAnswers, setBlankAnswers] = useState({});

  const trueLabel = getExamTranslation(lang, "trueVal");
  const falseLabel = getExamTranslation(lang, "falseVal");
  const yourAnswerLabel = getExamTranslation(lang, "yourAnswer");
  const shortAnswerPlaceholder = getExamTranslation(lang, "placeholder");
  const missingWordLabel = getExamTranslation(lang, "missingWord");
  const missingWordPlaceholder = getExamTranslation(lang, "missingWordPlaceholder");

  const isMatching = rawType === "matching";
  const isTrueFalse = rawType === "true_false" || rawType === "true-false";
  const isShortAnswer =
    rawType === "short_answer" ||
    rawType === "short-answer" ||
    rawType === "essay" ||
    rawType === "long_answer" ||
    rawType === "long-answer";
  const isFillInBlank =
    rawType === "fill_in_the_blank" ||
    rawType === "fill-in-the-blank" ||
    rawType === "fill_in_blank" ||
    rawType === "fill-in-blank";

  const optionEntries = normalizeOptions(questionOptions);
  const rawQuestionStr = displayText(questionText);
  const { parts: blankParts, blankCount } = isFillInBlank
    ? splitBlankSegments(rawQuestionStr)
    : { parts: [rawQuestionStr], blankCount: 0 };

  return (
    <div
      className={cn(card, "@container", "p-4", "sm:p-6", "shadow-2xl", "hover:border-indigo-500/30", "transition", "duration-200", "animate-slide-in-up", "[content-visibility:auto] [contain-intrinsic-size:1px_180px]")}
      style={{ animationDelay: `${index * 0.1}s` }}
    >
      <div className="min-w-0">
        {isFillInBlank && blankCount > 0 ? (
          <div
            dir={isRTL ? "rtl" : "ltr"}
            className="text-base sm:text-lg font-semibold text-foreground mb-4 break-words leading-loose text-start"
          >
            {blankParts.map((part, partIdx) => {
              if (partIdx % 2 === 1) {
                const blankIdx = (partIdx - 1) / 2;
                const val = blankAnswers[blankIdx] ?? "";
                return (
                  <input
                    key={partIdx}
                    type="text"
                    value={val}
                    onChange={(e) =>
                      setBlankAnswers((prev) => ({ ...prev, [blankIdx]: e.target.value }))
                    }
                    placeholder={missingWordPlaceholder}
                    aria-label={`${missingWordLabel} ${blankIdx + 1}`}
                    style={{ width: `${Math.max(12, Math.min(28, val.length + 4))}ch` }}
                    className="mx-1.5 inline-block rounded-lg border border-indigo-500/40 border-b-2 border-b-indigo-400 bg-input px-2.5 py-0.5 text-sm sm:text-base font-medium text-foreground placeholder:text-muted-foreground/60 focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/25 align-baseline transition"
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
          <p dir={isRTL ? "rtl" : "ltr"} className={cn("text-base sm:text-lg font-semibold text-foreground mb-4 break-words leading-relaxed whitespace-pre-line text-start")}>
            {rawQuestionStr}
          </p>
        )}

        {/* Options / Answer Input Display */}
        {isMatching ? (
          <MatchingPreview question={question} selectedLanguage={selectedLanguage} />
        ) : isTrueFalse ? (
          <div className="space-y-3" dir={isRTL ? "rtl" : "ltr"}>
            {[
              { key: "T", label: trueLabel },
              { key: "F", label: falseLabel },
            ].map((opt) => {
              const isSelected = previewAnswer === opt.key;
              return (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setPreviewAnswer(opt.key)}
                  aria-pressed={isSelected}
                  className={cn(
                    "group w-full flex items-center gap-3 p-3 rounded-xl border transition duration-150 cursor-pointer text-start",
                    isSelected
                      ? "bg-indigo-500/15 border-indigo-500/60 shadow-md shadow-indigo-500/10"
                      : "bg-input border-border hover:bg-surface-elevated hover:border-accent/30"
                  )}
                >
                  <div
                    className={cn(
                      "w-8 h-8 border-2 rounded-full flex items-center justify-center font-semibold flex-shrink-0 transition",
                      isSelected
                        ? "border-indigo-400 bg-indigo-500 text-white"
                        : "border-border group-hover:border-accent/50 text-secondary-foreground"
                    )}
                  >
                    {opt.key}
                  </div>
                  <span className="text-secondary-foreground font-medium">{opt.label}</span>
                </button>
              );
            })}
          </div>
        ) : isShortAnswer ? (
          <div dir={isRTL ? "rtl" : "ltr"} className="space-y-1.5">
            <Label htmlFor={`preview-short-answer-${index}`}>{yourAnswerLabel}</Label>
            <Textarea
              id={`preview-short-answer-${index}`}
              value={previewAnswer}
              onChange={(e) => setPreviewAnswer(e.target.value)}
              placeholder={shortAnswerPlaceholder}
              rows={4}
            />
          </div>
        ) : isFillInBlank ? (
          blankCount === 0 ? (
            <div dir={isRTL ? "rtl" : "ltr"} className="space-y-1.5">
              <Label htmlFor={`preview-fill-blank-${index}`}>{missingWordLabel}</Label>
              <Input
                id={`preview-fill-blank-${index}`}
                type="text"
                hasIcon={false}
                value={previewAnswer}
                onChange={(e) => setPreviewAnswer(e.target.value)}
                placeholder={missingWordPlaceholder}
              />
            </div>
          ) : null
        ) : optionEntries.length > 0 ? (
          <div className="space-y-2" dir={isRTL ? "rtl" : "ltr"}>
            {optionEntries.map(([key, text]) => {
              const isSelected = previewAnswer === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setPreviewAnswer(key)}
                  aria-pressed={isSelected}
                  className={cn(
                    "group w-full flex items-center gap-3 p-3 rounded-xl border transition duration-150 cursor-pointer text-start",
                    isSelected
                      ? "bg-indigo-500/15 border-indigo-500/60 shadow-md shadow-indigo-500/10"
                      : "bg-input border-border hover:bg-surface-elevated hover:border-accent/30"
                  )}
                >
                  <div
                    className={cn(
                      "w-8 h-8 border-2 rounded-full flex items-center justify-center font-semibold flex-shrink-0 transition",
                      isSelected
                        ? "border-indigo-400 bg-indigo-500 text-white"
                        : "border-border group-hover:border-accent/50 text-secondary-foreground"
                    )}
                  >
                    {key}
                  </div>
                  <span dir={isRTL ? "rtl" : "ltr"} className="text-secondary-foreground break-words whitespace-pre-line">
                    {displayText(text)}
                  </span>
                </button>
              );
            })}
          </div>
        ) : null}
      </div>
    </div>
  );
}

export default QuestionCard;
