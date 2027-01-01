"use client";

import { useState } from "react";
import { cn } from "@/lib/cn.js";
import { examInputSmall, examText, examTextSmall, focusRing } from "@/lib/ui.js";
import { Input, Label, Textarea } from "@/components/ui";
import { findQuestionType } from "@/config/questionTypes/index.js";
import { normalizeQuestionOptionEntries } from "@/utils/parseQuestionOptions.js";
import { toDisplayText } from "@/utils/displayText.js";
import { getExamTranslation } from "@/utils/translations.js";
import { SHARED_ANSWERS } from "./answers/index.js";
import FormulaText from "./FormulaText.jsx";
import MatchingPreview from "./MatchingPreview.jsx";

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

function ChoicesPreview({ options, dir }) {
  const [answer, setAnswer] = useState("");
  const entries = normalizeQuestionOptionEntries(options);
  if (entries.length === 0) return null;
  return (
    <div className="space-y-2" dir={dir}>
      {entries.map(([key, text]) => (
        <PreviewOption
          key={key}
          optionKey={key}
          selected={answer === key}
          onSelect={setAnswer}
          className="break-words whitespace-pre-line"
        >
          <FormulaText text={toDisplayText(text)} />
        </PreviewOption>
      ))}
    </div>
  );
}

function TrueFalsePreview({ lang, dir }) {
  const [answer, setAnswer] = useState("");
  return (
    <div className="space-y-3" dir={dir}>
      {[["T", "trueVal"], ["F", "falseVal"]].map(([key, label]) => (
        <PreviewOption key={key} optionKey={key} selected={answer === key} onSelect={setAnswer} className="font-medium">
          {getExamTranslation(lang, label)}
        </PreviewOption>
      ))}
    </div>
  );
}

function ShortAnswerPreview({ index, lang, dir }) {
  const [answer, setAnswer] = useState("");
  const id = `preview-short-answer-${index}`;
  return (
    <div dir={dir} className="space-y-1.5">
      <Label htmlFor={id}>{getExamTranslation(lang, "yourAnswer")}</Label>
      <Textarea
        id={id}
        value={answer}
        onChange={(e) => setAnswer(e.target.value)}
        placeholder={getExamTranslation(lang, "placeholder")}
        rows={4}
        className={examTextSmall}
      />
    </div>
  );
}

function FillInBlankPreview({ index, lang, dir }) {
  const [answer, setAnswer] = useState("");
  const id = `preview-fill-blank-${index}`;
  return (
    <div dir={dir} className="space-y-1.5">
      <Label htmlFor={id}>{getExamTranslation(lang, "missingWord")}</Label>
      <Input
        id={id}
        type="text"
        hasIcon={false}
        className={examInputSmall}
        value={answer}
        onChange={(e) => setAnswer(e.target.value)}
        placeholder={getExamTranslation(lang, "missingWordPlaceholder")}
      />
    </div>
  );
}

function SharedPreview({ type, question, options, selectedLanguage, lang, dir }) {
  const [answer, setAnswer] = useState("");
  const Answer = SHARED_ANSWERS[type];
  return (
    <div dir={dir}>
      <Answer question={{ ...question, options }} value={answer} onChange={setAnswer} language={lang} contentLanguage={selectedLanguage} />
    </div>
  );
}

const PREVIEW_ANSWERS = {
  multiple_choice: ChoicesPreview,
  true_false: TrueFalsePreview,
  short_answer: ShortAnswerPreview,
  fill_in_the_blank: FillInBlankPreview,
  matching: MatchingPreview,
};

/** Where a teacher can try out a question of any type. One without a known type shows the choices it has. */
export default function PreviewAnswer({ type, ...props }) {
  if (SHARED_ANSWERS[type]) return <SharedPreview type={type} {...props} />;
  const Preview = findQuestionType(type) ? PREVIEW_ANSWERS[type] : ChoicesPreview;
  return <Preview {...props} />;
}
