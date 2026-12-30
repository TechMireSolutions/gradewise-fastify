"use client";

import Link from "next/link";
import { FaArrowLeft } from "react-icons/fa";
import { cn } from "@/lib/cn.js";
import { card, focusRing, panel } from "@/lib/ui.js";
import { Button, Label, Select } from "@/components/ui";
import { EXAM_LANGUAGES, getExamTranslation, isRTLLanguage, translations } from "@/utils/translations.js";

export default function ExamLanguageSelector({
  selectedLanguage,
  onLanguageChange,
  onStart,
  loading = false,
  children,
}) {
  const isRTL = isRTLLanguage(selectedLanguage);
  const welcomeText = getExamTranslation(selectedLanguage, "welcome");
  const selectLangLabel = getExamTranslation(selectedLanguage, "selectLanguage");
  const startBtnText = loading
    ? getExamTranslation(selectedLanguage, "starting")
    : getExamTranslation(selectedLanguage, "start");
  const instructionsTitle = getExamTranslation(selectedLanguage, "instructions");
  const instructionsList = translations[selectedLanguage]?.instructionsList || translations.en.instructionsList;

  return (
    <div className="min-h-dvh flex items-center justify-center p-4" dir={isRTL ? "rtl" : "ltr"}>
      <div className={cn("w-full max-w-2xl", card, "shadow-2xl p-6 sm:p-8 space-y-6")}>
        <div className="flex items-center justify-start">
          <Link
            href="/student/dashboard"
            className={cn(
              "inline-flex items-center gap-2 min-h-11 px-3 -ms-3 rounded-xl text-sm font-medium text-muted-foreground hover:text-foreground hover:bg-surface-elevated transition-colors",
              focusRing
            )}
          >
            <FaArrowLeft className={cn("w-3.5 h-3.5 shrink-0", isRTL && "rotate-180")} aria-hidden="true" />
            <span>{getExamTranslation(selectedLanguage, "backToDashboard")}</span>
          </Link>
        </div>

        <div className="text-center">
          <h1 className="text-2xl sm:text-3xl font-bold text-foreground text-balance">
            {welcomeText}
          </h1>
          <p className="text-muted-foreground text-sm mt-1 text-pretty">
            {getExamTranslation(selectedLanguage, "prepare")}
          </p>
        </div>

        <div>
          <Label htmlFor="exam-language">{selectLangLabel}</Label>
          <Select
            id="exam-language"
            value={selectedLanguage}
            onChange={(e) => onLanguageChange(e.target.value)}
            disabled={loading}
          >
            {EXAM_LANGUAGES.map(({ value, name, nativeName, rtl }) => (
              <option key={value} value={value}>
                {name === nativeName ? name : `${name} - ${nativeName}`} ({rtl ? "RTL" : "LTR"})
              </option>
            ))}
          </Select>
        </div>

        {instructionsList && instructionsList.length > 0 && (
          <div className={cn(panel, "p-4 space-y-2 text-start")}>
            <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              {instructionsTitle}
            </p>
            <ul className="text-sm space-y-1.5 text-secondary-foreground list-disc ps-5">
              {instructionsList.map((inst, idx) => (
                <li key={idx}>{inst}</li>
              ))}
            </ul>
          </div>
        )}

        {children}

        <Button
          type="button"
          variant="primary"
          onClick={onStart}
          disabled={loading}
          className="w-full py-3.5 text-base font-bold shadow-lg shadow-indigo-500/20"
        >
          {startBtnText}
        </Button>
      </div>
    </div>
  );
}
