"use client";

import { cn } from "@/lib/cn.js";
import { focusRing, statusTone, shape } from "@/lib/ui.js";
import {
  FaCheck,
  FaExclamationTriangle,
  FaSync,
  FaEdit,
} from "react-icons/fa";
import { Label, Select, Input, LoadingSpinner, Button } from "@/components/ui/index.js";
import { defaultModelMap } from "../../hooks/useSuperAdminApiConfig.js";

export default function StepModelSelection({
  selectedPurpose,
  selectedProvider,
  currentProviderMeta,
  currentProviderTheme,
  currentProviderKeys,
  purposeLabel,
  selectedModel,
  onSelectModel,
  fetchedModels,
  isFetchingModels,
  fetchModelsError,
  onLoadLiveModels,
  isCustomModelMode,
  onSetCustomModelMode,
  configLoading,
  isKeyEmpty,
  parsedKeys,
}) {
  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <div className="flex flex-wrap items-center gap-2 mb-1">
          <span className="text-xs font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-400">
            Step 4 of 4
          </span>
          <span className="text-xs text-muted-foreground">·</span>
          <span className={cn("text-xs font-semibold px-2.5 py-1 rounded-xl whitespace-nowrap", currentProviderTheme.badge)}>
            {currentProviderMeta.name}
          </span>
          <span className="text-xs text-muted-foreground">·</span>
          <span className="text-xs text-muted-foreground font-medium">{purposeLabel}</span>
        </div>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <h3 className="text-xl font-bold text-foreground text-balance">
            Select Model for {currentProviderMeta.name}
          </h3>
          <button
            type="button"
            onClick={onLoadLiveModels}
            disabled={isFetchingModels}
            className={cn(
              "inline-flex min-h-11 px-2 rounded-xl items-center gap-1.5 text-xs text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer disabled:opacity-50",
              focusRing
            )}
          >
            <FaSync className={cn("w-3 h-3", isFetchingModels && "animate-spin")} />
            <span>{isFetchingModels ? "Fetching…" : "Re-fetch live models"}</span>
          </button>
        </div>
        <p className="text-sm text-muted-foreground mt-1 text-pretty">
          Models are dynamically fetched live from {currentProviderMeta.name}&apos;s API using your credentials.
        </p>
      </div>

      {/* Dynamic Loading State */}
      {isFetchingModels && (
        <div className="p-8 rounded-xl bg-surface-elevated/50 border border-border flex flex-col items-center justify-center text-center space-y-3 animate-fade-in">
          <LoadingSpinner size="lg" />
          <div className="space-y-1">
            <h4 className="text-sm font-bold text-foreground">
              Connecting to {currentProviderMeta.name} API…
            </h4>
            <p className="text-xs text-muted-foreground max-w-sm">
              Querying available models with your authorized credentials.
            </p>
          </div>
        </div>
      )}

      {/* Fetch Error & Manual Input Fallback */}
      {!isFetchingModels && fetchModelsError && (
        <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-700 dark:text-amber-400 space-y-2.5 animate-fade-in">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <FaExclamationTriangle className="w-3.5 h-3.5 flex-shrink-0" />
              <span>{fetchModelsError}</span>
            </div>
            <Button
              type="button"
              variant="secondary"
              onClick={onLoadLiveModels}
              className="text-xs py-2 px-3 w-fit shadow-none bg-amber-500/20 hover:bg-amber-500/30 text-foreground border-amber-500/40"
            >
              <FaSync className="w-3 h-3" /> Retry Fetching
            </Button>
          </div>
          <p className="text-muted-foreground text-xs">
            You can type any model name supported by {currentProviderMeta.name} manually below.
          </p>
        </div>
      )}

      {/* Live Fetched Models Available */}
      {!isFetchingModels && fetchedModels.length > 0 && !isCustomModelMode && (
        <div className="space-y-4 animate-fade-in">
          {/* Live Success Banner */}
          <div className={cn("p-3 border text-xs flex flex-wrap items-center justify-between gap-2", statusTone.success, shape.panel)}>
            <span className="flex items-center gap-2 font-semibold truncate">
              <FaCheck className="w-3.5 h-3.5 flex-shrink-0" />
              <span>
                Discovered <strong>{fetchedModels.length}</strong> available models live from {currentProviderMeta.name} API
              </span>
            </span>
            <button
              type="button"
              onClick={() => onSetCustomModelMode(true)}
              className={cn(
                "inline-flex min-h-11 px-2 rounded-xl items-center gap-1 text-xs text-muted-foreground hover:text-foreground cursor-pointer flex-shrink-0",
                focusRing
              )}
            >
              <FaEdit className="w-2.5 h-2.5" />
              <span>Enter custom name</span>
            </button>
          </div>

          {/* Top 3 Quick-Pick Cards */}
          <div className="space-y-1.5">
            <Label className="font-semibold text-xs uppercase tracking-wider text-muted-foreground block">
              Top Discovered Models
            </Label>
            <div role="radiogroup" aria-label="Top Discovered Models" className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {fetchedModels.slice(0, 3).map((m) => {
                const isCur = selectedModel === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    role="radio"
                    aria-checked={isCur}
                    onClick={() => onSelectModel(m.id)}
                    className={cn(
                      "p-3.5 rounded-xl border text-start transition cursor-pointer flex flex-col justify-between min-h-[110px] group",
                      isCur
                        ? "bg-indigo-500/15 border-indigo-500 ring-2 ring-indigo-500/30 shadow-sm"
                        : "bg-surface-elevated hover:bg-btn-secondary border-border hover:border-border/80",
                      focusRing
                    )}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span
                        className={cn(
                          "text-xs font-semibold px-2 py-0.5 rounded-xl whitespace-nowrap",
                          isCur
                            ? "bg-indigo-600 text-white"
                            : "bg-btn-secondary text-muted-foreground border border-border"
                        )}
                      >
                        {m.isDefault ? "Recommended" : "Discovered"}
                      </span>
                      {isCur && <FaCheck className="w-3 h-3 text-indigo-600 dark:text-indigo-400" />}
                    </div>
                    <div className="mt-2">
                      <div className="font-mono font-bold text-xs text-foreground truncate">{m.id}</div>
                      <p className="text-xs text-muted-foreground line-clamp-2 mt-0.5 leading-tight text-pretty">
                        {m.name || m.description || m.id}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Full Select Menu with All Discovered Models */}
          <div className="bg-surface-elevated/60 border border-border rounded-xl p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between">
              <Label htmlFor="add-llm-model-select" className="font-semibold text-xs uppercase tracking-wider text-muted-foreground">
                All Live Models ({fetchedModels.length} available)
              </Label>
              <span className="text-xs font-mono px-2 py-0.5 rounded-lg bg-btn-secondary border border-border text-foreground font-semibold">
                {selectedModel}
              </span>
            </div>

            <Select
              id="add-llm-model-select"
              value={selectedModel}
              onChange={(e) => onSelectModel(e.target.value)}
              disabled={configLoading}
              className="font-medium font-mono text-sm"
            >
              {fetchedModels.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name && m.name !== m.id ? `${m.name} (${m.id})` : m.id}
                </option>
              ))}
              {selectedModel && !fetchedModels.some((m) => m.id === selectedModel) && (
                <option value={selectedModel}>
                  {selectedModel} (Active Configured Model)
                </option>
              )}
            </Select>

            <p className="text-xs text-muted-foreground">
              The chosen model will be activated in PostgreSQL as <code className="font-mono text-muted-foreground">{selectedPurpose.toUpperCase()}_{selectedProvider.toUpperCase()}_MODEL</code>.
            </p>
          </div>
        </div>
      )}

      {/* Custom Model Input Mode (or fallback when models couldn't be fetched) */}
      {!isFetchingModels && (isCustomModelMode || fetchedModels.length === 0) && (
        <div className="bg-surface-elevated/60 border border-border rounded-xl p-4 sm:p-5 space-y-3 animate-fade-in">
          <div className="flex items-center justify-between">
            <Label htmlFor="custom-model-input" className="font-semibold text-xs uppercase tracking-wider text-muted-foreground">
              Model Identifier (Live API / Custom)
            </Label>
            {fetchedModels.length > 0 && (
              <button
                type="button"
                onClick={() => onSetCustomModelMode(false)}
                className={cn("inline-flex min-h-11 items-center px-2 rounded-xl text-xs text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer", focusRing)}
              >
                Back to fetched list
              </button>
            )}
          </div>

          <Input
            id="custom-model-input"
            type="text"
            hasIcon={false}
            autoCorrect="off"
            autoCapitalize="none"
            spellCheck={false}
            value={selectedModel}
            onChange={(e) => onSelectModel(e.target.value)}
            placeholder={`e.g. ${defaultModelMap[selectedProvider] || "model-name"}`}
            className="font-mono"
            autoFocus
          />

          <p className="text-xs text-muted-foreground">
            Enter any valid model ID supported by your {currentProviderMeta.name} account (including fine-tuned models).
          </p>
        </div>
      )}

      {/* Review Summary Box */}
      <div className="rounded-xl border border-indigo-500/30 bg-gradient-to-br from-indigo-500/10 via-transparent to-violet-500/10 p-5 space-y-3">
        <h4 className="text-xs font-bold uppercase tracking-wider text-foreground flex items-center gap-2">
          <FaCheck className="w-3 h-3 text-indigo-600 dark:text-indigo-400" />
          Configuration Review
        </h4>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div className="p-3 rounded-xl bg-card border border-border">
            <span className="text-muted-foreground block text-xs">API Purpose</span>
            <strong className="text-foreground text-sm font-semibold">{purposeLabel}</strong>
          </div>

          <div className="p-3 rounded-xl bg-card border border-border">
            <span className="text-muted-foreground block text-xs">AI Provider</span>
            <strong className="text-foreground text-sm font-semibold flex items-center gap-1.5 mt-0.5">
              <span className={cn("w-2 h-2 rounded-full", currentProviderTheme.dot)} />
              {currentProviderMeta.name}
            </strong>
          </div>

          <div className="p-3 rounded-xl bg-card border border-border">
            <span className="text-muted-foreground block text-xs">API Key Status</span>
            <strong className="text-foreground text-sm font-semibold truncate block mt-0.5">
              {!isKeyEmpty ? (
                <span className="font-mono text-emerald-700 dark:text-emerald-400">
                  ••••{parsedKeys[0].slice(-4)} ({parsedKeys.length} new key{parsedKeys.length !== 1 ? "s" : ""} ready)
                </span>
              ) : (
                <span className="text-muted-foreground">
                  Using existing pool ({currentProviderKeys.length} key{currentProviderKeys.length !== 1 ? "s" : ""})
                </span>
              )}
            </strong>
          </div>

          <div className="p-3 rounded-xl bg-card border border-border">
            <span className="text-muted-foreground block text-xs">Active Model</span>
            <strong className="font-mono text-foreground text-sm font-semibold truncate block mt-0.5">
              {selectedModel || "(none selected)"}
            </strong>
          </div>
        </div>
      </div>
    </div>
  );
}
