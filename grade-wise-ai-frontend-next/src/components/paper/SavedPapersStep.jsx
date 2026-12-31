import { useState } from "react";
import { FaCopy, FaFolderOpen, FaPlus, FaTrash } from "react-icons/fa";
import { Button, ErrorState, Modal, StatusBadge } from "@/components/ui";
import BusyNotice from "@/components/ui/BusyNotice.jsx";
import LanguageFlag from "@/components/ui/LanguageFlag.jsx";
import { formatDateTime } from "@/utils/formatDate.js";

function SavedPaper({ paper, isBusy, disabled, onOpen, onCopy, onDelete, t }) {
  return (
    <li className="flex flex-col gap-3 rounded-xl border border-border bg-card/70 p-4 sm:flex-row sm:items-center">
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <LanguageFlag language={paper.language} size="md" />
        <div className="min-w-0 space-y-1">
          <h3 className="break-words font-semibold text-foreground">{paper.title}</h3>
          <p className="text-xs text-muted-foreground">
            {t("questionCount").replace("{count}", paper.questionCount)} · {formatDateTime(paper.updatedAt)}
          </p>
          {paper.downloadedAt && (
            <StatusBadge variant="success" size="sm">
              {t("downloaded")}
            </StatusBadge>
          )}
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button type="button" size="sm" onClick={onOpen} loading={isBusy} disabled={disabled} aria-label={`${t("openPaper")}: ${paper.title}`}>
          {!isBusy && <FaFolderOpen aria-hidden="true" />}
          {t("openPaper")}
        </Button>
        <Button type="button" size="sm" variant="secondary" onClick={onCopy} disabled={disabled} aria-label={`${t("copyPaper")}: ${paper.title}`}>
          <FaCopy aria-hidden="true" />
          {t("copyPaper")}
        </Button>
        <Button type="button" size="sm" variant="secondary" onClick={onDelete} disabled={disabled} aria-label={`${t("deletePaper")}: ${paper.title}`}>
          <FaTrash aria-hidden="true" />
          {t("deletePaper")}
        </Button>
      </div>
    </li>
  );
}

/** Papers made before for this assessment. `saved` comes from `useSavedPapers`. */
export default function SavedPapersStep({ saved, onStartNew, t }) {
  const [toDelete, setToDelete] = useState(null);

  if (saved.isLoading) {
    return (
      <BusyNotice>
        <p role="status">{t("loadingPapers")}</p>
      </BusyNotice>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted-foreground">{t("savedPapersHint")}</p>
        <Button type="button" onClick={onStartNew} disabled={Boolean(saved.busyId)} className="shrink-0">
          <FaPlus aria-hidden="true" />
          {t("newPaper")}
        </Button>
      </div>

      {saved.error ? (
        <ErrorState title={t("papersFailed")} message={saved.error} onRetry={saved.refetch} />
      ) : (
        <ul className="space-y-3">
          {saved.papers.map((paper) => (
            <SavedPaper
              key={paper.id}
              paper={paper}
              isBusy={saved.busyId === paper.id}
              disabled={Boolean(saved.busyId)}
              onOpen={() => saved.open(paper.id)}
              onCopy={() => saved.copy(paper.id)}
              onDelete={() => setToDelete(paper)}
              t={t}
            />
          ))}
        </ul>
      )}

      <Modal
        isOpen={Boolean(toDelete)}
        onClose={() => setToDelete(null)}
        type="error"
        title={t("deletePaperTitle")}
        message={t("deletePaperText").replace("{title}", toDelete?.title ?? "")}
        confirmText={t("deletePaper")}
        cancelText={t("cancel")}
        closeLabel={t("close")}
        zIndex="z-[120]"
        onConfirm={() => saved.remove(toDelete.id)}
      />
    </div>
  );
}
