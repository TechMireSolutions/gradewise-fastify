"use client";

import { useId, useState } from "react";
import { FaChevronDown } from "react-icons/fa";
import PassageText from "@/components/assessments/PassageText.jsx";
import { cn } from "@/lib/cn.js";
import { card, examText, focusRing } from "@/lib/ui.js";
import { detectLanguage, getExamTranslation, getTextDirection } from "@/utils/translations.js";

/**
 * The passage that the open question is about: beside it on wide screens, above it on small ones, where it
 * can be closed. It stays open, closed or scrolled as the student left it until another passage begins.
 */
export default function ExamPassage({ passage, questions, language }) {
  const [isOpen, setIsOpen] = useState(true);
  const id = useId();
  const numbers = questions.flatMap((question, index) => (question.passage === passage.position ? [index + 1] : []));
  const t = (key) => getExamTranslation(language, key, { from: numbers[0], to: numbers.at(-1) });

  return (
    <section
      {...getTextDirection(language)}
      aria-labelledby={`${id}-title`}
      className={cn(card, "flex flex-col overflow-hidden lg:sticky lg:top-36 lg:max-h-[calc(100dvh-11rem)]")}
    >
      <div className="flex items-start justify-between gap-3 border-b border-border px-4 py-3 sm:px-6">
        <div className="min-w-0">
          <h2 id={`${id}-title`} dir="auto" lang={detectLanguage(passage.title)} className={cn("break-words text-base font-semibold text-foreground", examText)}>
            {passage.title || t("passage")}
          </h2>
          <p className="text-sm text-muted-foreground text-pretty">{t(numbers.length > 1 ? "passageHint" : "passageHintOne")}</p>
        </div>
        <button
          type="button"
          aria-expanded={isOpen}
          aria-controls={`${id}-text`}
          aria-label={t(isOpen ? "hidePassage" : "showPassage")}
          onClick={() => setIsOpen((prev) => !prev)}
          className={cn("flex min-h-11 min-w-11 shrink-0 cursor-pointer items-center justify-center rounded-lg text-primary lg:hidden", focusRing)}
        >
          <FaChevronDown aria-hidden="true" className={cn("size-4 transition-transform duration-150", isOpen && "rotate-180")} />
        </button>
      </div>
      {/* It scrolls by itself, so the keyboard must reach it. */}
      <div
        id={`${id}-text`}
        role="region"
        tabIndex={0}
        aria-labelledby={`${id}-title`}
        className={cn("max-h-[40dvh] overflow-y-auto overscroll-contain px-4 py-4 sm:px-6 lg:max-h-none", focusRing, !isOpen && "hidden lg:block")}
      >
        <PassageText text={passage.text} />
      </div>
    </section>
  );
}
