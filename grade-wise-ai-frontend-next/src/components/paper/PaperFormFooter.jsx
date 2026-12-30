import { cn } from "@/lib/cn.js";
import { focusRing } from "@/lib/ui.js";
import { FaDownload, FaEdit } from "react-icons/fa";
import { Button } from "@/components/ui";
import LoadingSpinner from "@/components/ui/LoadingSpinner.jsx";

/** Cancel, edit questions and generate buttons under the paper settings. */
export default function PaperFormFooter({
  customCount,
  loading,
  loadingQuestions,
  t,
  onCancel,
  onEditQuestions,
  onGenerate,
}) {
  return (
    <div className="border-t border-border flex flex-col sm:flex-row items-center justify-between gap-3 sm:gap-4 pt-4 mt-6">
      <Button
        type="button"
        variant="secondary"
        onClick={onCancel}
        disabled={loading}
        className={cn("font-bold w-full sm:w-auto min-h-[44px]", focusRing)}
      >
        {t("cancel")}
      </Button>

      <div className="flex flex-col sm:flex-row items-center gap-3 w-full sm:w-auto">
        <Button
          type="button"
          variant="secondary"
          onClick={onEditQuestions}
          disabled={loadingQuestions || loading}
          className={cn(
            "font-bold w-full sm:w-auto text-sm min-h-[44px] flex items-center justify-center gap-2 border-indigo-500/30 text-indigo-700 dark:text-indigo-300",
            focusRing
          )}
        >
          {loadingQuestions ? (
            <LoadingSpinner size="xs" />
          ) : (
            <FaEdit className="text-sm" />
          )}
          <span>
            {customCount
              ? `Review / Edit (${customCount})`
              : "Edit Questions First"}
          </span>
        </Button>

        <Button
          type="button"
          variant="success"
          onClick={onGenerate}
          disabled={loading}
          className={cn(
            "font-bold w-full sm:w-auto text-sm sm:text-base min-h-[44px] shadow-lg shadow-emerald-500/20",
            focusRing
          )}
        >
          {loading ? (
            <>
              <LoadingSpinner size="sm" color="white" type="dots" />
              <span>{t("generating")}</span>
            </>
          ) : (
            <>
              <FaDownload className="text-lg sm:text-xl" />
              <span>{t("generateDownload")}</span>
            </>
          )}
        </Button>
      </div>
    </div>
  );
}
