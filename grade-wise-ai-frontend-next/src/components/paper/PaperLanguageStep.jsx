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
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20">
          <FaGlobe className="text-xs" /> Multilingual Exam Generator
        </span>
        <h3 className="text-2xl sm:text-3xl font-extrabold text-foreground tracking-tight text-balance">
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
            "w-full text-start p-5 sm:p-6 rounded-2xl border-2 transition duration-200 cursor-pointer group relative overflow-hidden",
            focusRing,
            selectedLanguage === "all"
              ? "border-accent bg-accent/10 shadow-lg shadow-teal-500/10 ring-2 ring-accent/30"
              : "border-border bg-card/70 hover:bg-card hover:border-accent/50 hover:shadow-lg"
          )}
        >
          <div className="absolute top-0 end-0 -mt-8 -me-8 w-40 h-40 bg-gradient-to-br from-indigo-500/15 via-teal-500/10 to-transparent rounded-full blur-2xl pointer-events-none" />

          <div className="relative flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start sm:items-center gap-4">
              <div className="w-13 h-13 rounded-2xl bg-gradient-to-br from-indigo-500 via-teal-500 to-sky-400 p-3 flex items-center justify-center text-white shadow-lg shadow-teal-500/25 shrink-0 group-hover:scale-105 transition-transform duration-200">
                <FaGlobe className="w-7 h-7" />
              </div>
              <div>
                <div className="flex items-center gap-2.5 flex-wrap">
                  <h4 className="text-lg sm:text-xl font-bold text-foreground group-hover:text-accent transition-colors">
                    {allOption.name || "All 4 Languages"}
                  </h4>
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold uppercase tracking-wider bg-teal-500/15 text-teal-700 dark:text-teal-300 border border-teal-500/30">
                    ★ Recommended
                  </span>
                </div>
                <p className="text-xs sm:text-sm text-muted-foreground mt-1 max-w-xl leading-relaxed">
                  {allOption.description ||
                    "Generate a consolidated exam paper containing all 4 supported languages"}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3.5 self-end sm:self-center shrink-0">
              <div className="flex items-center -space-x-1.5 p-1 bg-surface-elevated/90 backdrop-blur-sm rounded-lg border border-border shadow-xs">
                <FlagUK className="w-6 h-4" />
                <FlagPK className="w-6 h-4" />
                <FlagSA className="w-6 h-4" />
                <FlagIR className="w-6 h-4" />
              </div>
              <div
                className={cn(
                  "w-9 h-9 rounded-full flex items-center justify-center transition duration-200 border",
                  selectedLanguage === "all"
                    ? "bg-accent text-brand-navy border-accent shadow-md shadow-teal-500/20"
                    : "border-border text-muted-foreground group-hover:text-foreground group-hover:border-accent group-hover:bg-accent/10 group-hover:translate-x-0.5"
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
        <span className="relative bg-card px-4 text-xs font-semibold tracking-wider uppercase text-muted-foreground">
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
                "group relative p-4 sm:p-5 rounded-2xl border-2 transition duration-200 cursor-pointer text-start flex items-center justify-between gap-3",
                focusRing,
                isSelected
                  ? "border-accent bg-accent/10 shadow-md shadow-teal-500/10 ring-2 ring-accent/30"
                  : "border-border bg-card/70 hover:bg-card hover:border-accent/50 hover:shadow-md"
              )}
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="w-12 h-12 rounded-xl bg-surface-elevated border border-border flex items-center justify-center shadow-xs shrink-0 group-hover:scale-105 transition-transform duration-200">
                  <LanguageFlag language={lang.value} size="lg" />
                </div>

                <div className="min-w-0">
                  <div className="flex flex-wrap items-baseline gap-2">
                    <h5 className="text-base sm:text-lg font-bold text-foreground group-hover:text-accent transition-colors truncate">
                      {lang.name || lang.label.split(" ").slice(1).join(" ")}
                    </h5>
                    <span
                      className={cn(
                        "text-sm font-semibold text-secondary-foreground shrink-0",
                        isRTLLanguage(lang.value) && "font-quran"
                      )}
                    >
                      ({lang.nativeName || ""})
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground mt-0.5 flex items-center gap-2">
                    <span className="inline-block w-1.5 h-1.5 rounded-full bg-teal-500" />
                    <span>{lang.badge || (isRtl ? "RTL Layout" : "LTR Layout")}</span>
                  </p>
                </div>
              </div>

              <div
                className={cn(
                  "w-8 h-8 rounded-full flex items-center justify-center transition duration-200 border shrink-0",
                  isSelected
                    ? "bg-accent text-brand-navy border-accent shadow-sm"
                    : "border-border text-muted-foreground group-hover:text-foreground group-hover:border-accent group-hover:bg-accent/10 group-hover:translate-x-0.5"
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
