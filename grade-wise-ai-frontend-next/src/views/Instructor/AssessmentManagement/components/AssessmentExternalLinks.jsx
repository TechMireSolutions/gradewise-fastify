"use client";

import { cn } from "@/lib/cn.js";
import { btn, card, focusRing, iconBadge } from "@/lib/ui.js";
import { Input, Label, StatusBadge } from "@/components/ui/index.js";
import { FiLink, FiPlus, FiTrash2, FiGlobe, FiFileText, FiAlertTriangle } from "react-icons/fi";
import FormFieldError from "@/components/ui/FormFieldError.jsx";
import { ASSESSMENT_LIMITS } from "@/config/assessmentRules.js";
import { classifyExternalLink } from "../utils/assessmentBuilderUtils.js";

export default function AssessmentExternalLinks({
  externalLinks = [""],
  linkEntries,
  errors = {},
  onLinkChange,
  onAddLink,
  onRemoveLink,
  onBlur,
  disabled = false,
}) {
  const rows = Array.isArray(linkEntries)
    ? linkEntries
    : externalLinks.map((url, idx) => ({ id: `legacy-link-${idx}`, url }));

  const canAddMore = rows.length < ASSESSMENT_LIMITS.MAX_LINKS;
  const nonEmptyCount = rows.filter((entry) => entry.url.trim().length > 0).length;

  return (
    <div className={cn(card, "@container", "shadow-2xl overflow-hidden")}>
      <div className="px-6 py-4 border-b border-border bg-input flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className={cn("p-2.5 rounded-xl", iconBadge)}>
            <FiLink className="text-white text-base" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-foreground text-balance">Resource Links</h2>
            <p className="text-xs text-muted-foreground text-pretty">
              Paste public Google Drive PDFs (&quot;Anyone with the link&quot;) or web pages for AI context
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <StatusBadge variant={nonEmptyCount > 0 ? "info" : "neutral"}>
            {nonEmptyCount} / {ASSESSMENT_LIMITS.MAX_LINKS}
          </StatusBadge>
          <button
            type="button"
            onClick={onAddLink}
            disabled={disabled || !canAddMore}
            className={cn(
              btn.secondary,
              "min-h-11 py-2 px-3.5 text-xs font-semibold flex items-center gap-1.5 rounded-xl cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed",
              focusRing
            )}
          >
            <FiPlus aria-hidden="true" />
            Add Link
          </button>
        </div>
      </div>

      <div className="p-6 sm:p-8 space-y-4">
        {rows.map((entry, index) => {
          const inputId = `external-link-${index}`;
          const errorId = `${inputId}-error`;
          const errorMessage = errors[inputId];
          const info = classifyExternalLink(entry.url);

          return (
            <div key={entry.id} className="space-y-1.5">
              <div className="flex items-start gap-2.5">
                <div className="flex-1 min-w-0">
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
                    error={Boolean(errorMessage)}
                    aria-describedby={errorMessage ? errorId : undefined}
                    onChange={(e) => onLinkChange(index, e.target.value)}
                    onBlur={() => onBlur?.(inputId)}
                    placeholder="https://drive.google.com/file/d/... or https://example.com/guide"
                    disabled={disabled}
                  />
                </div>

                <button
                  type="button"
                  onClick={() => onRemoveLink(index)}
                  disabled={disabled || (rows.length <= 1 && !entry.url.trim())}
                  aria-label={`Remove resource link ${index + 1}`}
                  className={cn(
                    "min-h-11 min-w-11 shrink-0 flex items-center justify-center rounded-xl text-red-700 dark:text-red-400 hover:bg-red-500/10 active:scale-95 transition cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed",
                    focusRing
                  )}
                >
                  <FiTrash2 className="text-base" aria-hidden="true" />
                </button>
              </div>

              <FormFieldError id={errorId} message={errorMessage} />

              {!errorMessage && info.status === "valid" && (
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  {info.kind === "google_drive" && (
                    <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-medium">
                      <FiFileText className="h-3.5 w-3.5" aria-hidden="true" />
                      Google Drive link detected
                    </span>
                  )}
                  {info.kind === "web" && (
                    <span className="inline-flex items-center gap-1 text-indigo-700 dark:text-indigo-300 font-medium">
                      <FiGlobe className="h-3.5 w-3.5" aria-hidden="true" />
                      Web page · {info.host}
                    </span>
                  )}
                  {info.warning && (
                    <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-400 font-medium">
                      <FiAlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      {info.warning}
                    </span>
                  )}
                </div>
              )}
            </div>
          );
        })}

        <p className="text-xs text-muted-foreground text-pretty">
          Links must be publicly accessible. Files are fetched at generation time and are never uploaded or stored on the server.
        </p>
      </div>
    </div>
  );
}
