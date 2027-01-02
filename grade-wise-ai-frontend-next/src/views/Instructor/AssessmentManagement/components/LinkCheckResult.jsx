import { FiAlertTriangle, FiCheckCircle, FiFileText, FiGlobe, FiLoader, FiMic } from "react-icons/fi";
import { cn } from "@/lib/cn.js";
import { SOURCE_KINDS } from "@/config/sourceKinds.js";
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
    const { name, kind, type, minutes, pageCount, readablePages, picturePages = 0 } = result;
    const label = SOURCE_KINDS[kind] ?? "source";
    if (type === "recording") {
      return {
        icon: FiMic,
        tone: "success",
        text:
          `“${name}” · ${label}${minutes ? `, ${minutes} ${minutes === 1 ? "minute" : "minutes"}` : ""}. After you save, the AI writes down what is said and shown. ` +
          "This needs a Gemini key, and long recordings cost more than text.",
      };
    }
    if (type === "text") return { icon: FiCheckCircle, tone: "success", text: `“${name}” · ${label}, can be read${describeContent(result)}` };
    const pages = `${pageCount} ${pageCount === 1 ? "page" : "pages"}`;
    if (picturePages > 0) {
      return {
        icon: FiAlertTriangle,
        tone: "warning",
        text:
          `“${name}” · ${kind === "picture" ? label : pages}. ${picturePages === pageCount ? "The text" : `The text of ${picturePages} of them`} is a picture or has damaged letters. ` +
          "After you save, the AI reads it from pictures, which uses the AI key. Review the text before students start.",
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
  const labels = {
    drive_file: "Google Drive file",
    google_doc: "Google Docs document",
    google_slides: "Google Slides presentation",
    google_sheet: "Google Sheets spreadsheet",
    youtube: "YouTube video",
  };
  const kind = getSourceLinkKind(url);
  return { icon: labels[kind] ? FiFileText : FiGlobe, tone: "neutral", text: `${labels[kind] ?? "Web page or file"} · not checked yet` };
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
