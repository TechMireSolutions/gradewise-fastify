import { getExamTranslation, isRTLLanguage } from "@/utils/translations.js";
import { extractMatchingColumns } from "@/utils/matchingColumns.js";

/**
 * Instructor-facing matching preview: full-width single-line pairs with a
 * narrow left column (~35%) and a wide right column (~65%) so answers reach
 * the right edge instead of showing the raw JSON stored in `options[0]`.
 */
export default function MatchingPreview({ question, selectedLanguage = "en" }) {
  const { leftItems, rightItems } = extractMatchingColumns(question, selectedLanguage);
  const isRTL = isRTLLanguage(selectedLanguage);
  const columnA = getExamTranslation(selectedLanguage, "columnA");
  const columnB = getExamTranslation(selectedLanguage, "columnB");
  const unavailableMsg = getExamTranslation(selectedLanguage, "matchingUnavailable");

  if (leftItems.length === 0 && rightItems.length === 0) {
    return <p className="text-sm text-muted-foreground text-pretty">{unavailableMsg}</p>;
  }

  const pairCount = Math.max(leftItems.length, rightItems.length);

  return (
    <div dir={isRTL ? "rtl" : "ltr"} className="space-y-2" data-testid="matching-preview">
      <div className="flex items-center gap-3 px-3">
        <p className="w-[35%] shrink-0 text-xs font-bold uppercase tracking-wider text-muted-foreground text-start">
          {columnA}
        </p>
        <p className="min-w-0 flex-1 text-xs font-bold uppercase tracking-wider text-muted-foreground text-start">
          {columnB}
        </p>
      </div>

      <div className="space-y-2">
        {Array.from({ length: pairCount }, (_, i) => (
          <div
            key={i}
            className="flex items-start gap-3 rounded-xl border border-border bg-input p-3"
          >
            <div className="flex w-[35%] shrink-0 items-start gap-2 min-w-0">
              <span className="font-semibold text-muted-foreground tabular-nums">{i + 1}.</span>
              <span className="text-sm text-secondary-foreground break-words">{leftItems[i] ?? ""}</span>
            </div>
            <div className="flex min-w-0 flex-1 items-start gap-2">
              <span className="font-semibold text-muted-foreground tabular-nums">
                {String.fromCharCode(65 + i)}.
              </span>
              <span className="text-sm text-secondary-foreground break-words">{rightItems[i] ?? ""}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
