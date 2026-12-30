"use client";

import { useState } from "react";
import { cn } from "@/lib/cn.js";
import { card as uiCard } from "@/lib/ui.js";
import { FaKey, FaFlask, FaPlus } from "react-icons/fa";
import { Button, EmptyState } from "@/components/ui/index.js";
import StoredKeysFilter from "./StoredKeysFilter.jsx";
import { StoredKeysCards, StoredKeysDesktopTable } from "./StoredKeysRows.jsx";
import {
  ALL_PROVIDERS,
  providerLabels,
  providerTheme,
  defaultModelMap,
  getPurposeLabel,
} from "../constants/superAdminConstants.js";

function AddLlmButton({ className, onClick }) {
  return (
    <Button
      type="button"
      variant="primary"
      onClick={onClick}
      className={cn("gap-2 shadow-md shadow-indigo-500/20", className)}
    >
      <FaPlus className="w-3.5 h-3.5" />
      <span>Add New LLM</span>
    </Button>
  );
}

export default function StoredKeysTable({
  purpose,
  aiState,
  activeProvider,
  actionLoading,
  onSelectProvider,
  onOpenSettings,
  onTestStoredKey,
  onDeleteStoredKey,
}) {
  const [filterProvider, setFilterProvider] = useState("all");
  const [isTestingAll, setIsTestingAll] = useState(false);
  const [copiedSnippet, setCopiedSnippet] = useState(null);

  // Collect all keys stored under the current purpose across all providers
  const allPurposeKeys = ALL_PROVIDERS.flatMap((prov) =>
    (aiState?.[purpose]?.[prov]?.list || []).map((k) => ({
      ...k,
      provider: prov,
      providerLabel: providerLabels[prov],
      model: aiState?.[purpose]?.[prov]?.model || defaultModelMap[prov],
      theme: providerTheme[prov],
      testStatus: aiState?.[purpose]?.[prov]?.testStatus?.[k.index],
    }))
  );

  const displayedKeys =
    filterProvider === "all"
      ? allPurposeKeys
      : allPurposeKeys.filter((k) => k.provider === filterProvider);

  const providersWithKeys = ALL_PROVIDERS.filter((provider) =>
    allPurposeKeys.some((key) => key.provider === provider)
  );

  const handleTestAllKeys = async () => {
    if (displayedKeys.length === 0 || isTestingAll) return;
    setIsTestingAll(true);
    for (const k of displayedKeys) {
      await onTestStoredKey(purpose, k.provider, k.index);
    }
    setIsTestingAll(false);
  };

  const handleCopySnippet = (snippet) => {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(snippet);
      setCopiedSnippet(snippet);
      setTimeout(() => setCopiedSnippet(null), 1800);
    }
  };

  const handleSelectFilter = (provider) => {
    setFilterProvider(provider);
    if (provider !== "all") onSelectProvider?.(provider);
  };

  const openSettings = () => onOpenSettings?.(activeProvider);

  const rowProps = {
    keys: displayedKeys,
    getCopyProps: (key) => ({
      storedKey: key,
      copied: copiedSnippet === key.snippet,
      onCopy: handleCopySnippet,
    }),
    getActionProps: (key) => ({
      storedKey: key,
      isDeleting: actionLoading === `delete-key-${purpose}-${key.provider}-${key.index}`,
      onTest: () => onTestStoredKey(purpose, key.provider, key.index),
      onDelete: () => onDeleteStoredKey(purpose, key.provider, key.index, key.snippet),
    }),
    onChangeModel: (key) => onOpenSettings?.(key.provider, 4, purpose),
  };

  return (
    <div className={cn(uiCard, "shadow-2xl overflow-hidden hover:border-indigo-500/30 transition duration-200")}>
      {/* Card Header */}
      <div className="px-6 py-5 border-b border-border bg-input flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className="p-2.5 rounded-xl bg-btn-secondary text-foreground">
            <FaKey className="w-4 h-4 text-muted-foreground" />
          </span>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-lg font-bold text-foreground">
                Stored Keys
              </h3>
              <span className="px-2.5 py-1 rounded-xl text-xs font-semibold bg-btn-secondary text-muted-foreground border border-border">
                {allPurposeKeys.length} key{allPurposeKeys.length !== 1 ? "s" : ""}
              </span>
            </div>
            <p className="text-muted-foreground text-xs mt-0.5">
              {getPurposeLabel(purpose)} pool · load-balanced automatically
            </p>
          </div>
        </div>

        {/* Header Action Buttons */}
        <div className="flex items-center gap-2">
          {displayedKeys.length > 1 && (
            <Button
              type="button"
              variant="secondary"
              onClick={handleTestAllKeys}
              disabled={isTestingAll}
              className="gap-2 text-xs sm:text-sm font-semibold"
            >
              <FaFlask className="w-3.5 h-3.5 text-indigo-500" />
              <span>{isTestingAll ? "Testing All…" : `Test All (${displayedKeys.length})`}</span>
            </Button>
          )}

          <AddLlmButton className="text-xs sm:text-sm font-semibold" onClick={openSettings} />
        </div>
      </div>

      {providersWithKeys.length > 1 && (
        <StoredKeysFilter
          keys={allPurposeKeys}
          providers={providersWithKeys}
          selected={filterProvider}
          onSelect={handleSelectFilter}
        />
      )}

      {displayedKeys.length === 0 ? (
        <EmptyState
          icon={FaKey}
          title="No keys stored yet"
          description={`Add a new LLM to populate the ${getPurposeLabel(purpose)} pool.`}
          action={<AddLlmButton onClick={openSettings} />}
          className="border-0 bg-transparent py-16"
        />
      ) : (
        <>
          <StoredKeysDesktopTable {...rowProps} />
          <StoredKeysCards {...rowProps} />
        </>
      )}
    </div>
  );
}
