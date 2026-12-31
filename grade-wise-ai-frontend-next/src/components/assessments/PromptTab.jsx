import { cn } from "@/lib/cn.js";
import { focusRing } from "@/lib/ui.js";
import { FaFileAlt, FaLanguage, FaCopy } from "react-icons/fa";
import { LANGUAGE_OPTIONS } from "@/utils/translations.js";
import ErrorState from "@/components/ui/ErrorState.jsx";
import StatusBadge from "@/components/ui/StatusBadge.jsx";
import BusyNotice from "@/components/ui/BusyNotice.jsx";
import LanguagePicker from "./LanguagePicker.jsx";
import FailedLinksNotice from "./FailedLinksNotice.jsx";
import PageCoverageNotice from "@/components/assessments/PageCoverageNotice.jsx";

export default function PromptTab({
  aiPrompt,
  aiPromptLoading,
  aiPromptError,
  onRetry,
  copied,
  onCopy,
  selectedLanguage,
  onLanguageChange,
}) {
  const languageName = LANGUAGE_OPTIONS.find(({ value }) => value === selectedLanguage)?.name ?? selectedLanguage;
  const hasPages = aiPrompt?.pageCoverage?.pagesAvailable > 0;

  return (
    <div className="animate-fade-in">
      <div className="mb-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center">
                <FaFileAlt className="text-indigo-500 dark:text-indigo-400 text-sm" />
              </div>
              <h2 className="text-xl sm:text-2xl font-bold text-foreground tracking-tight">
                AI Prompt Blueprint
              </h2>
              {aiPrompt?.languageLabel && (
                <StatusBadge variant="info">
                  <FaLanguage /> {aiPrompt.languageLabel}
                </StatusBadge>
              )}
            </div>
            <p className="mt-1 text-sm text-muted-foreground text-pretty">
              What the AI is told when it writes this assessment. The rules are in English, and the questions
              are written in the language you choose.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <LanguagePicker label="Question language" value={selectedLanguage} onChange={onLanguageChange} />

            <button
              type="button"
              onClick={onCopy}
              disabled={!aiPrompt || aiPromptLoading}
              className={cn(
                "inline-flex min-h-11 items-center gap-1.5 px-3.5 py-1.5 bg-btn-secondary hover:bg-indigo-500/20 border border-border hover:border-indigo-500/40 text-secondary-foreground hover:text-indigo-700 dark:hover:text-indigo-300 rounded-xl font-medium text-xs transition duration-200 active:scale-95 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed",
                focusRing
              )}
            >
              <FaCopy /> {copied ? "Copied!" : "Copy Full Prompt"}
            </button>
          </div>
        </div>
      </div>

      {!aiPromptLoading && <FailedLinksNotice links={aiPrompt?.failedLinks} className="mb-4" />}

      {aiPromptLoading ? (
        <BusyNotice>
          <p>Loading the AI prompt for {languageName} questions...</p>
        </BusyNotice>
      ) : aiPrompt ? (
        <div className="space-y-4">
          {aiPrompt.estimate && (
            <p className="text-sm text-muted-foreground text-pretty">
              About {aiPrompt.estimate.tokens.toLocaleString("en")} tokens in {aiPrompt.estimate.calls} AI{" "}
              {aiPrompt.estimate.calls === 1 ? "call" : "calls"} for each exam. This is an estimate and does not
              include the AI&apos;s replies.
            </p>
          )}
          {hasPages && (
            <p className="text-sm text-muted-foreground text-pretty">
              Pages are picked at random, so each exam is written from different ones.
            </p>
          )}
          <PageCoverageNotice coverage={aiPrompt.pageCoverage} />
          <pre
            dir="ltr"
            tabIndex={0}
            aria-label="AI prompt"
            className={cn(
              "max-h-[32rem] overflow-y-auto whitespace-pre-wrap break-words rounded-xl border border-border bg-muted p-3.5 font-mono text-xs leading-relaxed text-muted-foreground",
              focusRing
            )}
          >
            {aiPrompt.unifiedPrompt}
          </pre>
        </div>
      ) : (
        <ErrorState title="Could not load the AI prompt" message={aiPromptError ?? undefined} onRetry={onRetry} />
      )}
    </div>
  );
}
