import { getLinkError, looksLikePdf } from "../../../../utils/sourceLinks.js";
import { hasInstructions } from "./assessmentSummary.js";
import { combineAnalyses } from "./questionSuggestion.js";

/** What the checked links say about the form as a whole. `linkChecks` is from `useLinkChecks`. No React here. */
export function readLinkChecks(urls, linkChecks) {
  const filled = [...new Set(urls.map((url) => url.trim()).filter(Boolean))];
  const results = filled.map((url) => linkChecks.getResult(url));
  const pdfs = results.filter((result) => result?.ok && result.type === "pages");
  return {
    analysis: combineAnalyses(results),
    isChecking: results.includes("checking"),
    unchecked: filled.filter((url, index) => !results[index] && !getLinkError(url)),
    pdfs,
    hasPdf: pdfs.length > 0 || filled.some(looksLikePdf),
    allFailed:
      filled.length > 0 && filled.every((url, index) => getLinkError(url) || (results[index]?.ok === false && !results[index].isTemporary)),
  };
}

/** Whether no link can be read and no instructions say what to ask about, so that no student can start. */
export const hasNothingToRead = ({ prompt, externalLinks }, blocks, linkChecks) =>
  readLinkChecks(externalLinks, linkChecks).allFailed && !hasInstructions(prompt, blocks);
