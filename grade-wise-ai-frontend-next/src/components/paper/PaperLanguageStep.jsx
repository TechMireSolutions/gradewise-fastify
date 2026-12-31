"use client";

import { cn } from "@/lib/cn.js";
import { focusRing } from "@/lib/ui.js";
import { FaGlobe, FaArrowRight, FaCheck } from "react-icons/fa";
import { LANGUAGE_OPTIONS, isRTLLanguage } from "@/utils/translations.js";
import LanguageFlag, { FlagUK, FlagPK, FlagSA, FlagIR } from "@/components/ui/LanguageFlag.jsx";

export default function PaperLanguageStep({
  selectedLanguage,
  onSelectLanguage,
  t,
}) {
  const allOption = LANGUAGE_OPTIONS.find((l) => l.value === "all");
  const singleLanguages = LANGUAGE_OPTIONS.filter((l) => l.value !== "all");

  return (
    <div className="space-y-6">
      <div className="text-center max-w-xl mx-auto space-y-2">
        <h3 className="text-2xl sm:text-3xl font-semibold text-foreground text-balance">
          {t("selectLanguage")}
        </h3>
        <p className="text-muted-foreground text-sm sm:text-base leading-relaxed text-pretty">
          {t("selectLanguageDesc")}
        </p>
      </div>

      {allOption && (
        <button
          type="button"
          aria-pressed={selectedLanguage === "all"}
          onClick={() => onSelectLanguage(allOption.value)}
          className={cn(
            "w-full text-start p-5 sm:p-6 rounded-xl border transition duration-200 cursor-pointer group relative overflow-hidden",
            focusRing,
            selectedLanguage === "all"
              ? "border-primary bg-primary/10"
              : "border-border bg-card/70 hover:bg-card hover:border-primary/50"
          )}
        >
          <div className="relative flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start sm:items-center gap-4">
              <FaGlobe className="size-6 shrink-0 text-muted-foreground" aria-hidden="true" />
              <div>
                <div className="flex items-center gap-2.5 flex-wrap">
                  <h4 className="text-lg sm:text-xl font-semibold text-foreground group-hover:text-primary transition-colors">
                    {allOption.name || "All 4 Languages"}
                  </h4>
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-medium bg-primary/10 text-primary border border-primary/30">
                    Recommended
                  </span>
                </div>
                <p className="text-xs sm:text-sm text-muted-foreground mt-1 max-w-xl leading-relaxed">
                  {allOption.description ||
                    "Generate a consolidated exam paper containing all 4 supported languages"}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3.5 self-end sm:self-center shrink-0">
              <div className="flex items-center -space-x-1.5 p-1 bg-surface-elevated/90 rounded-md border border-border">
                <FlagUK className="w-6 h-4" />
                <FlagPK className="w-6 h-4" />
                <FlagSA className="w-6 h-4" />
                <FlagIR className="w-6 h-4" />
              </div>
              <div
                className={cn(
                  "w-9 h-9 rounded-full flex items-center justify-center transition duration-200 border",
                  selectedLanguage === "all"
                    ? "bg-primary text-primary-foreground border-primary"
                    : "border-border text-muted-foreground group-hover:text-foreground group-hover:border-primary group-hover:bg-primary/10"
                )}
              >
                {selectedLanguage === "all" ? (
                  <FaCheck className="w-4 h-4" />
                ) : (
                  <FaArrowRight className="w-4 h-4" />
                )}
              </div>
            </div>
          </div>
        </button>
      )}

      <div className="relative flex items-center justify-center my-6">
        <div className="absolute inset-0 flex items-center">
          <div className="w-full border-t border-border" />
        </div>
        <span className="relative bg-card px-4 text-xs font-semibold text-muted-foreground">
          Or select single language
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {singleLanguages.map((lang) => {
          const isSelected = selectedLanguage === lang.value;
          const isRtl = lang.rtl;
          return (
            <button
              key={lang.value}
              type="button"
              aria-pressed={isSelected}
              onClick={() => onSelectLanguage(lang.value)}
              className={cn(
                "group relative p-4 sm:p-5 rounded-xl border transition duration-200 cursor-pointer text-start flex items-center justify-between gap-3",
                focusRing,
                isSelected
                  ? "border-primary bg-primary/10"
                  : "border-border bg-card/70 hover:bg-card hover:border-primary/50"
              )}
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="w-12 h-12 rounded-lg bg-surface-elevated border border-border flex items-center justify-center shrink-0 transition-transform duration-200">
                  <LanguageFlag language={lang.value} size="lg" />
                </div>

                <div className="min-w-0">
                  <div className="flex flex-wrap items-baseline gap-2">
                    <h5 className="text-base sm:text-lg font-semibold text-foreground group-hover:text-primary transition-colors truncate">
                      {lang.name || lang.label.split(" ").slice(1).join(" ")}
                    </h5>
                    <span
                      lang={lang.value}
                      className={cn(
                        "text-sm font-semibold text-secondary-foreground shrink-0 urdu:font-urdu",
                        isRTLLanguage(lang.value) && "font-quran"
                      )}
                    >
                      ({lang.nativeName || ""})
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground mt-0.5 flex items-center gap-2">
                    <span>{lang.badge || (isRtl ? "RTL Layout" : "LTR Layout")}</span>
                  </p>
                </div>
              </div>

              <div
                className={cn(
                  "w-8 h-8 rounded-full flex items-center justify-center transition duration-200 border shrink-0",
                  isSelected
                    ? "bg-primary text-primary-foreground border-primary"
                    : "border-border text-muted-foreground group-hover:text-foreground group-hover:border-primary group-hover:bg-primary/10"
                )}
              >
                {isSelected ? (
                  <FaCheck className="w-3.5 h-3.5" />
                ) : (
                  <FaArrowRight className="w-3.5 h-3.5" />
                )}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
