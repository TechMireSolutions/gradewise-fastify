import { cn } from "@/lib/cn.js";
import { focusRing } from "@/lib/ui.js";
import { FaArrowLeft, FaEdit, FaListUl } from "react-icons/fa";
import { StatusBadge } from "@/components/ui";
import LanguageFlag from "@/components/ui/LanguageFlag.jsx";
import LoadingSpinner from "@/components/ui/LoadingSpinner.jsx";
import { LANGUAGE_OPTIONS } from "@/utils/translations.js";
import { formatQuestionType } from "@/utils/questionResult.js";

/** The chosen language and question types, above the paper settings. */
export default function PaperSummaryCard({
  selectedLanguage,
  blocks,
  customCount,
  loading,
  loadingQuestions,
  isRTL,
  t,
  onEditQuestions,
  onChangeLanguage,
}) {
  const language = LANGUAGE_OPTIONS.find((option) => option.value === selectedLanguage);

  return (
    <div className="bg-card/80 p-4 rounded-2xl border border-border space-y-3 shadow-sm">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-surface-elevated border border-border flex items-center justify-center shadow-xs shrink-0">
            <LanguageFlag language={selectedLanguage} size="md" />
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              {t("selectLanguage")}
            </p>
            <div className="flex items-center gap-2">
              <p className="text-base sm:text-lg font-bold text-foreground">
                {language?.name || selectedLanguage}
              </p>
              {selectedLanguage !== "all" && (
                <span className="text-sm font-semibold text-secondary-foreground">
                  ({language?.nativeName})
                </span>
              )}
              <span className="text-xs text-teal-700 dark:text-teal-300 font-semibold bg-teal-500/15 border border-teal-500/25 px-2 py-0.5 rounded-full">
                Selected
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onEditQuestions}
            disabled={loadingQuestions || loading}
            className={cn(
              "inline-flex min-h-11 items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border border-indigo-500/30 bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300 transition cursor-pointer shadow-xs active:scale-95",
              focusRing
            )}
          >
            {loadingQuestions ? (
              <LoadingSpinner size="xs" />
            ) : (
              <FaEdit className="text-xs" aria-hidden="true" />
            )}
            <span>
              {customCount
                ? `Custom Questions (${customCount})`
                : "Customize Questions"}
            </span>
          </button>

          <button
            type="button"
            onClick={onChangeLanguage}
            className={cn(
              "inline-flex min-h-11 items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border border-border bg-btn-secondary hover:bg-surface-elevated hover:border-accent/40 text-secondary-foreground hover:text-foreground transition cursor-pointer shadow-xs active:scale-95",
              focusRing
            )}
          >
            <FaArrowLeft className={cn("text-xs", isRTL && "rotate-180")} aria-hidden="true" />
            <span>{t("back")}</span>
          </button>
        </div>
      </div>

      {blocks?.length > 0 && (
        <div className="flex items-center gap-2 flex-wrap pt-2 border-t border-border/60">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
            <FaListUl className="text-indigo-600 dark:text-indigo-400" />
            {t("paperStructure")}:
          </span>
          {blocks.map((block, idx) => {
            const qType = formatQuestionType(block.question_type || block.questionType);
            const qCount = block.question_count || block.questionCount || 0;
            return (
              <StatusBadge key={block.id ?? idx} variant="info">
                {qType}: {qCount}
              </StatusBadge>
            );
          })}
        </div>
      )}
    </div>
  );
}
