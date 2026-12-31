import { FaCheck, FaCopy, FaExclamationTriangle, FaRedo } from "react-icons/fa";
import { Button } from "@/components/ui";
import { cn } from "@/lib/cn.js";
import { formatDateTime } from "@/utils/formatDate.js";

function BarButton({ icon: Icon, onClick, children }) {
  return (
    <Button type="button" variant="secondary" size="sm" onClick={onClick}>
      <Icon aria-hidden="true" />
      {children}
    </Button>
  );
}

/** Says whether the paper is saved, and what to do when it is not or may not be changed. */
export default function PaperSaveBar({ saving, onLoadLatest, t }) {
  const { status, message, isLocked, hasChanges } = saving;
  const copyButton = (
    <BarButton icon={FaCopy} onClick={saving.startNew}>
      {t("makeCopy")}
    </BarButton>
  );
  const notice = isLocked
    ? { text: t("lockedPaper").replace("{date}", formatDateTime(saving.downloadedAt)), actions: copyButton }
    : {
        failed: {
          text: `${t("notSaved")} ${message}`,
          actions: <BarButton icon={FaRedo} onClick={saving.saveNow}>{t("tryAgain")}</BarButton>,
        },
        conflict: {
          text: t("saveConflict"),
          actions: (
            <>
              <BarButton icon={FaRedo} onClick={onLoadLatest}>{t("loadLatest")}</BarButton>
              {copyButton}
            </>
          ),
        },
      }[status];

  if (notice) {
    return (
      <div
        className={cn(
          "flex flex-wrap items-center gap-3 rounded-lg border p-3",
          isLocked ? "border-border bg-surface-elevated" : "border-amber-500/25 bg-amber-500/10"
        )}
      >
        <FaExclamationTriangle className="shrink-0 text-amber-700 dark:text-amber-400" aria-hidden="true" />
        <p role={isLocked ? "status" : "alert"} className="min-w-0 flex-1 basis-52 text-sm text-foreground">
          {notice.text}
        </p>
        <div className="flex flex-wrap gap-2">{notice.actions}</div>
      </div>
    );
  }
  const isSaved = status === "saved" && !hasChanges;
  return (
    <p role="status" className="flex items-center justify-end gap-1.5 text-xs text-muted-foreground">
      {isSaved && <FaCheck className="text-emerald-700 dark:text-emerald-400" aria-hidden="true" />}
      {t(isSaved ? "saved" : "saving")}
    </p>
  );
}
