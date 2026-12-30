"use client";

import { cn } from "@/lib/cn.js";
import { focusRing } from "@/lib/ui.js";
import {
  FaCheck,
  FaFlask,
  FaExternalLinkAlt,
  FaExclamationTriangle,
  FaEye,
  FaEyeSlash,
} from "react-icons/fa";
import { Label, Textarea, LoadingSpinner, Button, StatusBadge } from "@/components/ui/index.js";
import TestResultBadge from "../TestResultBadge.jsx";
import { providerLabels } from "../../hooks/useSuperAdminApiConfig.js";

export default function StepApiKey({
  selectedProvider,
  currentProviderMeta,
  currentProviderTheme,
  currentProviderKeys,
  hasExistingKeys,
  purposeLabel,
  apiKey,
  onApiKeyChange,
  showKeySecret,
  onToggleShowKeySecret,
  parsedKeys,
  isKeyEmpty,
  detectedKeyProvider,
  onSelectProvider,
  isTesting,
  configLoading,
  testResult,
  onRunInlineTest,
}) {
  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <div className="flex flex-wrap items-center gap-2 mb-1">
          <span className="text-xs font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-400">
            Step 3 of 4
          </span>
          <span className="text-xs text-muted-foreground">·</span>
          <span className={cn("text-xs font-semibold px-2.5 py-1 rounded-xl whitespace-nowrap", currentProviderTheme.badge)}>
            {currentProviderMeta.name}
          </span>
          <span className="text-xs text-muted-foreground">·</span>
          <span className="text-xs text-muted-foreground font-medium">{purposeLabel}</span>
        </div>
        <h3 className="text-xl font-bold text-foreground text-balance">
          Enter {currentProviderMeta.name} API Key
        </h3>
        <p className="text-sm text-muted-foreground mt-1 text-pretty">
          Keys are securely encrypted at rest using AES-256. When you enter your key, we will automatically fetch all available models directly from {currentProviderMeta.name}&apos;s live API.
        </p>
      </div>

      {/* Status if provider already has keys */}
      {hasExistingKeys && (
        <div className="p-3.5 rounded-xl bg-surface-elevated border border-border flex items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 text-foreground font-medium">
            <span className="w-2 h-2 rounded-full bg-emerald-500 flex-shrink-0" />
            <span>
              <strong>{currentProviderKeys.length}</strong> active key{currentProviderKeys.length !== 1 ? "s" : ""} already in this pool.
            </span>
          </div>
          <span className="text-muted-foreground text-xs">
            You can add more keys or proceed directly to model selection.
          </span>
        </div>
      )}

      {/* Key Input & Security Toggle */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <Label htmlFor="add-llm-api-key" className="font-semibold text-xs uppercase tracking-wider text-muted-foreground">
            API Key Secret
          </Label>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onToggleShowKeySecret}
              aria-pressed={showKeySecret}
              className={cn(
                "inline-flex min-h-11 items-center gap-1.5 px-2 rounded-xl text-xs text-muted-foreground hover:text-foreground hover:bg-surface-elevated transition-colors cursor-pointer",
                focusRing
              )}
              aria-label={showKeySecret ? "Hide API key" : "Show API key"}
            >
              {showKeySecret ? <FaEyeSlash className="w-3 h-3" /> : <FaEye className="w-3 h-3" />}
              <span>{showKeySecret ? "Hide key" : "Show key"}</span>
            </button>
            <a
              href={currentProviderMeta.docsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={cn(
                "inline-flex min-h-11 px-2 rounded-xl items-center gap-1 text-xs text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer",
                focusRing
              )}
            >
              <span>Get Key</span>
              <FaExternalLinkAlt className="w-2.5 h-2.5" />
            </a>
          </div>
        </div>

        <Textarea
          id="add-llm-api-key"
          rows={3}
          autoCorrect="off"
          autoCapitalize="none"
          spellCheck={false}
          value={apiKey}
          onChange={(e) => onApiKeyChange(e.target.value)}
          placeholder={`Paste your ${currentProviderMeta.name} API key (e.g. ${currentProviderMeta.keyPlaceholder})`}
          className={cn(
            "font-mono leading-relaxed transition",
            !showKeySecret && "[-webkit-text-security:disc]",
            apiKey && "border-indigo-500 ring-2 ring-indigo-500/20"
          )}
          autoFocus
        />

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <p className="text-muted-foreground">
            Format: <code className="font-mono text-muted-foreground">{currentProviderMeta.keyPrefix}</code>. Comma-separated for bulk keys.
          </p>
          {parsedKeys.length > 1 && (
            <StatusBadge variant="info">
              {parsedKeys.length} keys detected for rotation
            </StatusBadge>
          )}
        </div>
      </div>

      {/* Real-time Prefix Auto-Detection Banner */}
      {detectedKeyProvider && (
        <div className="animate-fade-in">
          {detectedKeyProvider === selectedProvider ? (
            <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center gap-2.5 text-xs text-emerald-700 dark:text-emerald-400">
              <FaCheck className="w-3.5 h-3.5 flex-shrink-0" />
              <span>
                Recognized valid <strong className="text-foreground">{currentProviderMeta.name}</strong> key format.
              </span>
            </div>
          ) : (
            <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs text-amber-700 dark:text-amber-400">
              <div className="flex items-center gap-2">
                <FaExclamationTriangle className="w-3.5 h-3.5 flex-shrink-0" />
                <span>
                  This key looks like an <strong className="text-foreground">{providerLabels[detectedKeyProvider]}</strong> key.
                </span>
              </div>
              <Button
                type="button"
                variant="secondary"
                onClick={() => onSelectProvider(detectedKeyProvider)}
                className="text-xs py-2 px-3 w-fit shadow-none bg-amber-500/20 hover:bg-amber-500/30 text-foreground border-amber-500/40"
              >
                Switch to {providerLabels[detectedKeyProvider]}
              </Button>
            </div>
          )}
        </div>
      )}

      {/* Inline Test Action & Status */}
      <div className="p-4 rounded-xl bg-surface-elevated/50 border border-border space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Pre-Save Connection Test
            </h4>
            <p className="text-xs text-muted-foreground mt-0.5">
              Verify credentials against the provider API before proceeding to model selection.
            </p>
          </div>

          <Button
            type="button"
            variant="secondary"
            onClick={onRunInlineTest}
            disabled={isKeyEmpty || isTesting || configLoading}
            className="gap-2 text-xs font-semibold flex-shrink-0"
          >
            {isTesting ? (
              <>
                <LoadingSpinner size="sm" /> Testing…
              </>
            ) : (
              <>
                <FaFlask className="w-3.5 h-3.5 text-indigo-500" /> Test Connection
              </>
            )}
          </Button>
        </div>

        {testResult && (
          <div className="pt-2 border-t border-border">
            <TestResultBadge r={testResult} />
          </div>
        )}
      </div>
    </div>
  );
}
