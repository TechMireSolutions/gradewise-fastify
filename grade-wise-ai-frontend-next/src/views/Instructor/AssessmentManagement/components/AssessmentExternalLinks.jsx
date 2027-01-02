"use client";

import { cn } from "@/lib/cn.js";
import { btnSm, focusRing, statusTone } from "@/lib/ui.js";
import { Input, Label, StatusBadge } from "@/components/ui/index.js";
import { FiAlertTriangle, FiPlus, FiTrash2 } from "react-icons/fi";
import FormFieldError from "@/components/ui/FormFieldError.jsx";
import { ASSESSMENT_LIMITS } from "@/config/assessmentRules.js";
import { getLinkError } from "@/utils/sourceLinks.js";
import LinkCheckResult from "./LinkCheckResult.jsx";

/** The links that the AI reads, each with what its check found. */
export default function AssessmentExternalLinks({
  linkEntries,
  linkChecks,
  /** Every link was checked and failed, and no instructions say what to ask about. */
  hasNothingToRead = false,
  errors = {},
  onLinkChange,
  onAddLink,
  onRemoveLink,
  onBlur,
  disabled = false,
}) {
  const canAddMore = linkEntries.length < ASSESSMENT_LIMITS.MAX_LINKS;
  const filledCount = linkEntries.filter((entry) => entry.url.trim()).length;

  return (
    <section aria-labelledby="links-title" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h3 id="links-title" className="text-sm font-medium text-secondary-foreground">
            Resource links
          </h3>
          <p className="text-xs text-muted-foreground text-pretty">PDFs on Google Drive or a website, Google Docs, and web pages</p>
        </div>
        <div className="flex items-center gap-2">
          <StatusBadge variant={filledCount > 0 ? "info" : "neutral"}>
            {filledCount} / {ASSESSMENT_LIMITS.MAX_LINKS}
          </StatusBadge>
          <button type="button" onClick={onAddLink} disabled={disabled || !canAddMore} className={cn(btnSm.secondary, focusRing)}>
            <FiPlus aria-hidden="true" />
            Add Link
          </button>
        </div>
      </div>

      {linkEntries.map((entry, index) => {
        const inputId = `external-link-${index}`;
        const error = errors[inputId];
        const canCheck = Boolean(entry.url.trim()) && !getLinkError(entry.url);
        const result = linkChecks.getResult(entry.url);
        const isEmpty = !entry.url.trim();
        const canRemove = linkEntries.length > 1 || !isEmpty;

        return (
          <div key={entry.id} className="space-y-1.5">
            <div className="flex flex-wrap items-start gap-2.5 @md:flex-nowrap">
              <div className="min-w-0 basis-full @md:flex-1">
                <Label htmlFor={inputId} className="sr-only">
                  Resource Link {index + 1}
                </Label>
                <Input
                  type="url"
                  id={inputId}
                  name={inputId}
                  hasIcon={false}
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  value={entry.url}
                  error={Boolean(error)}
                  aria-describedby={error ? `${inputId}-error` : canCheck ? `${inputId}-check` : undefined}
                  onChange={(e) => onLinkChange(index, e.target.value)}
                  onBlur={() => onBlur?.(inputId)}
                  placeholder="https://drive.google.com/file/d/... or https://example.com/guide"
                  disabled={disabled}
                />
              </div>

              <button
                type="button"
                onClick={() => linkChecks.check(entry.url)}
                disabled={disabled || !canCheck || result === "checking"}
                aria-label={`${result && result !== "checking" ? "Check again" : "Check"} resource link ${index + 1}`}
                className={cn(btnSm.secondary, "shrink-0", isEmpty && "@max-md:hidden", focusRing)}
              >
                {result && result !== "checking" ? "Check again" : "Check"}
              </button>
              <button
                type="button"
                onClick={() => onRemoveLink(index)}
                disabled={disabled || !canRemove}
                aria-label={`Remove resource link ${index + 1}`}
                className={cn(
                  "min-h-11 min-w-11 shrink-0 flex items-center justify-center rounded-lg text-red-700 dark:text-red-400 hover:bg-red-500/10 active:scale-95 transition cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed",
                  !canRemove && "@max-md:hidden",
                  focusRing
                )}
              >
                <FiTrash2 className="text-base" aria-hidden="true" />
              </button>
            </div>

            <FormFieldError id={`${inputId}-error`} message={error} />
            <div role="status">
              {!error && canCheck && <LinkCheckResult id={`${inputId}-check`} url={entry.url} result={result} />}
            </div>
          </div>
        );
      })}

      {hasNothingToRead && (
        <p role="alert" className={cn("flex items-start gap-2.5 rounded-lg border px-3.5 py-2.5 text-sm text-pretty", statusTone.warning)}>
          <FiAlertTriangle className="mt-0.5 shrink-0" aria-hidden="true" />
          The AI has nothing to write questions from. You can save this assessment, but students cannot start it until a
          link can be read or you add AI instructions.
        </p>
      )}

      <p className="text-xs text-muted-foreground text-pretty">
        Links must be open to everyone. They are read when questions are written, and the files are not kept.
      </p>
    </section>
  );
}
