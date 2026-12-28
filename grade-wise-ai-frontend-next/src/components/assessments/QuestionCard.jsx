import { cn } from "@/lib/cn.js";
import { card } from "@/lib/ui.js";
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
  const questionType = question?.question_type || question?.questionType;
  const isRTL = isRTLLanguage(selectedLanguage);

  const trueLabel =
    selectedLanguage && selectedLanguage !== "all"
      ? getExamTranslation(selectedLanguage, "trueVal")
      : "True";
  const falseLabel =
    selectedLanguage && selectedLanguage !== "all"
      ? getExamTranslation(selectedLanguage, "falseVal")
      : "False";

  return (
    <div
      className={cn(card, "@container", "p-4", "sm:p-6", "shadow-2xl", "hover:border-indigo-500/30", "transition", "duration-200", "animate-slide-in-up", "[content-visibility:auto] [contain-intrinsic-size:1px_180px]")}
      style={{ animationDelay: `${index * 0.1}s` }}
    >
      <div className="min-w-0">
        <p dir={isRTL ? "rtl" : "ltr"} className={cn("text-base sm:text-lg font-semibold text-foreground mb-4 break-words leading-relaxed whitespace-pre-line text-start")}>
          {displayText(questionText)}
        </p>

        {/* Options Display */}
        {questionType === "matching" ? (
          <MatchingPreview question={question} selectedLanguage={selectedLanguage} />
        ) : questionType === "true_false" ? (
          <div className="space-y-3">
            <div
              dir={isRTL ? "rtl" : "ltr"}
              className="group flex items-center gap-3 p-3 bg-input rounded-xl border border-border hover:bg-surface-elevated hover:border-accent/30 transition duration-150 cursor-pointer"
            >
              <div className={cn("w-8", "h-8", "border-2", "border-border", "group-hover:border-accent/50", "rounded-full", "flex", "items-center", "justify-center", "font-semibold", "text-secondary-foreground", "flex-shrink-0")}>
                T
              </div>
              <span className={cn("text-secondary-foreground", "font-medium")}>{trueLabel}</span>
            </div>
            <div
              dir={isRTL ? "rtl" : "ltr"}
              className="group flex items-center gap-3 p-3 bg-input rounded-xl border border-border hover:bg-surface-elevated hover:border-accent/30 transition duration-150 cursor-pointer"
            >
              <div className={cn("w-8", "h-8", "border-2", "border-border", "group-hover:border-accent/50", "rounded-full", "flex", "items-center", "justify-center", "font-semibold", "text-secondary-foreground", "flex-shrink-0")}>
                F
              </div>
              <span className={cn("text-secondary-foreground", "font-medium")}>{falseLabel}</span>
            </div>
          </div>
        ) : questionOptions ? (
          <div className="space-y-2">
            {Object.entries(questionOptions).map(([key, text]) => (
              <div
                key={key}
                dir={isRTL ? "rtl" : "ltr"}
                className="group flex items-center gap-3 p-3 bg-input rounded-xl border border-border hover:bg-surface-elevated hover:border-accent/30 transition duration-150 cursor-pointer"
              >
                <div className={cn("w-8", "h-8", "border-2", "border-border", "group-hover:border-accent/50", "rounded-full", "flex", "items-center", "justify-center", "font-semibold", "text-secondary-foreground", "flex-shrink-0")}>
                  {key}
                </div>
                <span dir={isRTL ? "rtl" : "ltr"} className={cn("text-secondary-foreground", "break-words", "whitespace-pre-line")}>{displayText(text)}</span>
              </div>
            ))}
          </div>
        ) : null}
      </div>
    </div>
  );
}

export default QuestionCard;
