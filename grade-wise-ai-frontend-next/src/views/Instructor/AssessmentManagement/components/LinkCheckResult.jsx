import { FiAlertTriangle, FiCheckCircle, FiFileText, FiGlobe, FiLoader } from "react-icons/fi";
import { cn } from "@/lib/cn.js";
import { getSourceLinkKind } from "@/utils/sourceLinks.js";

const TONES = {
  success: "text-emerald-700 dark:text-emerald-400",
  warning: "text-amber-700 dark:text-amber-400",
  neutral: "text-muted-foreground",
};

/** What the text offers, and what was left out of it. */
function describeContent({ analysis, skippedPages = 0 }) {
  const parts = analysis?.parts;
  return [
    parts > 0 && ` · ${parts} usable ${parts === 1 ? "part" : "parts"}`,
    skippedPages > 0 && ` · ${skippedPages} ${skippedPages === 1 ? "page" : "pages"} of contents or references left out`,
  ]
    .filter(Boolean)
    .join("");
}

/** What is known about a link: its type before the check, and what the check found. */
function describe(url, result) {
  if (result === "checking") return { icon: FiLoader, tone: "neutral", text: "Checking whether this link can be read…", isBusy: true };
  if (result?.ok) {
    if (result.type === "text") return { icon: FiCheckCircle, tone: "success", text: `“${result.name}” · web page, can be read${describeContent(result)}` };
    const { name, pageCount, readablePages, picturePages = 0 } = result;
    const pages = `${pageCount} ${pageCount === 1 ? "page" : "pages"}`;
    if (picturePages > 0) {
      return {
        icon: FiAlertTriangle,
        tone: "warning",
        text:
          `“${name}” · ${pages}. The letters of ${picturePages === pageCount ? "all of them" : picturePages} are damaged in the file, ` +
          "so the AI will read pictures of these pages instead. Look at the sample questions before students start.",
      };
    }
    const isPartial = readablePages < pageCount;
    return {
      icon: isPartial ? FiAlertTriangle : FiCheckCircle,
      tone: isPartial ? "warning" : "success",
      text: `“${name}” · ${pages}, ${isPartial ? `${readablePages} readable. The others have no text, only pictures.` : "all readable"}${describeContent(result)}`,
    };
  }
  if (result) return { icon: FiAlertTriangle, tone: "warning", text: result.message };
  const labels = { drive_file: "Google Drive file", google_doc: "Google Docs document" };
  const kind = getSourceLinkKind(url);
  return { icon: labels[kind] ? FiFileText : FiGlobe, tone: "neutral", text: `${labels[kind] ?? "Web page or PDF"} · not checked yet` };
}

export default function LinkCheckResult({ id, url, result }) {
  const { icon: Icon, tone, text, isBusy } = describe(url, result);
  return (
    <p id={id} className={cn("flex items-start gap-1.5 text-xs font-medium", TONES[tone])}>
      <Icon className={cn("mt-0.5 h-3.5 w-3.5 shrink-0", isBusy && "animate-spin motion-reduce:animate-none")} aria-hidden="true" />
      <span className="min-w-0 break-words text-pretty">{text}</span>
    </p>
  );
}
