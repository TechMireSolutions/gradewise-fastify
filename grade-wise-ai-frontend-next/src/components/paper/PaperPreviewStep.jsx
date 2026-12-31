import { useSyncExternalStore } from "react";
import { FaArrowLeft, FaDownload, FaEdit, FaExternalLinkAlt, FaFileArchive, FaFileWord } from "react-icons/fa";
import { Button, ErrorState } from "@/components/ui";
import BusyNotice from "@/components/ui/BusyNotice.jsx";
import { TabList, TabPanel } from "@/components/ui/Tabs.jsx";
import { cn } from "@/lib/cn.js";
import { OPTION_LETTERS } from "./paperModalHelpers.js";
import usePaperPreview, { ANSWER_KEY } from "./hooks/usePaperPreview.js";

const WIDE_SCREEN = "(min-width: 640px)";
const subscribe = (onChange) => {
  const query = window.matchMedia(WIDE_SCREEN);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
};
/** Phones either cannot show a PDF inside a page or show only its first page. */
const canShowPdf = () => navigator.pdfViewerEnabled !== false && window.matchMedia(WIDE_SCREEN).matches;

/** Shows each version of the paper and the answer key, and downloads them. */
export default function PaperPreviewStep({ assessmentId, request, warnings, isRTL, onDownloaded, onBack, onEditQuestions, t }) {
  const preview = usePaperPreview({ assessmentId, request, onDownloaded });
  const { tab, changeTab, url, unprintable, error, retry, busy } = preview;
  const isInline = useSyncExternalStore(subscribe, canShowPdf, () => false);

  const versions = OPTION_LETTERS.slice(0, request.versionCount).map((letter, index) => ({
    value: String(index),
    label: request.versionCount > 1 ? `${t("version")} ${letter}` : t("paper"),
  }));
  const tabs = [...versions, { value: ANSWER_KEY, label: t("answerKey") }];
  const tabLabel = tabs.find(({ value }) => value === tab).label;

  return (
    <div className="space-y-4">
      {[...warnings, unprintable && t("unprintable").replace("{text}", unprintable)].filter(Boolean).map((warning) => (
        <p
          key={warning}
          role="status"
          className="rounded-xl border border-amber-500/25 bg-amber-500/10 p-3 text-sm text-foreground"
        >
          {warning}
        </p>
      ))}

      <TabList id="paper-preview" label={t("previewPaper")} tabs={tabs} value={tab} onChange={changeTab} />

      <TabPanel id="paper-preview" value={tab}>
        {error ? (
          <ErrorState title={t("pdfFailed")} message={error} onRetry={retry} />
        ) : !url ? (
          <BusyNotice>
            <p role="status">{t("preparingPdf")}</p>
          </BusyNotice>
        ) : isInline ? (
          <iframe src={url} title={tabLabel} className="h-[60dvh] w-full rounded-xl border border-border bg-white" />
        ) : (
          <p className="rounded-xl border border-border bg-input p-6 text-center text-sm text-muted-foreground">
            {t("noInlinePdf")}
          </p>
        )}
      </TabPanel>

      <div className="space-y-2 rounded-2xl border border-border bg-surface-elevated p-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
          <Button type="button" variant="success" onClick={preview.download} disabled={!url}>
            <FaDownload aria-hidden="true" />
            {t(tab === ANSWER_KEY ? "downloadKey" : "downloadPaper")}
          </Button>
          <Button type="button" variant="secondary" onClick={preview.downloadAll} loading={busy === "all"} disabled={Boolean(busy)}>
            {busy !== "all" && <FaFileArchive aria-hidden="true" />}
            {t("downloadAll")}
          </Button>
          <Button type="button" variant="secondary" onClick={preview.downloadWord} loading={busy === "word"} disabled={Boolean(busy)}>
            {busy !== "word" && <FaFileWord aria-hidden="true" />}
            {t("downloadWord")}
          </Button>
          {url && (
            <Button asChild variant="secondary">
              <a href={url} target="_blank" rel="noreferrer">
                <FaExternalLinkAlt aria-hidden="true" />
                {t("openPdf")}
              </a>
            </Button>
          )}
        </div>
        <p className="text-xs text-muted-foreground">{t("wordNote")}</p>
      </div>

      <div className="flex flex-col gap-3 border-t border-border pt-4 sm:flex-row">
        <Button type="button" variant="secondary" onClick={onBack}>
          <FaArrowLeft className={cn(isRTL && "rotate-180")} aria-hidden="true" />
          {t("backToSettings")}
        </Button>
        <Button type="button" variant="secondary" onClick={onEditQuestions}>
          <FaEdit aria-hidden="true" />
          {t("editQuestions")}
        </Button>
      </div>
    </div>
  );
}
