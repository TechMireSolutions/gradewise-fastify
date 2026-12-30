"use client";

import { moveFocusWithArrows } from "@/utils/arrowKeys.js";
import { cn } from "@/lib/cn.js";
import { focusRing } from "@/lib/ui.js";
import { FaCheck } from "react-icons/fa";
import {
  ALL_PROVIDERS,
  PROVIDER_META,
  providerTheme,
} from "../../constants/superAdminConstants.js";

export default function StepProvider({
  selectedPurpose,
  selectedProvider,
  onSelectProvider,
  aiState,
  purposeLabel,
}) {
  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <span className="text-xs font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-400">
          Step 2 of 4 · {purposeLabel}
        </span>
        <h3 className="text-xl font-bold text-foreground mt-1 text-balance">
          Select AI Provider
        </h3>
        <p className="text-sm text-muted-foreground mt-1 text-pretty">
          Choose the model family to configure for {purposeLabel}. All 6 providers are supported with load-balancing.
        </p>
      </div>

      <div role="radiogroup" onKeyDown={(event) => moveFocusWithArrows(event, "radio", { activate: true })} aria-label="AI Provider Selection" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
        {ALL_PROVIDERS.map((prov) => {
          const meta = PROVIDER_META[prov] || PROVIDER_META.gemini;
          const theme = providerTheme[prov] || providerTheme.gemini;
          const isSelected = selectedProvider === prov;
          const count = aiState?.[selectedPurpose]?.[prov]?.list?.length || 0;

          return (
            <button
              key={prov}
              type="button"
              role="radio"
              aria-checked={isSelected}
              onClick={() => onSelectProvider(prov)}
              className={cn(
                "p-4 rounded-xl border text-start transition duration-200 cursor-pointer flex flex-col justify-between min-h-[148px] relative group",
                isSelected
                  ? "bg-gradient-to-br from-indigo-500/15 to-violet-500/15 border-indigo-500 shadow-md ring-2 ring-indigo-500/30"
                  : "bg-surface-elevated hover:bg-btn-secondary border-border hover:border-border/80",
                focusRing
              )}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className={cn("w-2.5 h-2.5 rounded-full flex-shrink-0", theme.dot)} />
                  <span className="font-bold text-sm text-foreground">{meta.name}</span>
                </div>
                {isSelected ? (
                  <span className="w-5 h-5 rounded-full bg-indigo-600 text-white flex items-center justify-center text-xs shadow-sm flex-shrink-0">
                    <FaCheck />
                  </span>
                ) : count > 0 ? (
                  <span className="text-xs px-2 py-0.5 rounded-xl bg-btn-secondary border border-border text-muted-foreground flex-shrink-0 whitespace-nowrap">
                    {count} active
                  </span>
                ) : null}
              </div>

              <div className="my-2">
                <span className={cn("text-xs font-semibold px-2 py-0.5 rounded-xl inline-block mb-1 whitespace-nowrap", theme.badge)}>
                  {meta.badge}
                </span>
                <p className="text-xs text-muted-foreground line-clamp-2 leading-relaxed text-pretty">
                  {meta.tagline}
                </p>
              </div>

              <div className="text-xs text-muted-foreground font-mono truncate border-t border-border/40 pt-1.5 mt-auto">
                Provider: {prov}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
