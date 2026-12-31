"use client";

import { useId, useState } from "react";
import { FiAlertTriangle, FiCheck, FiLoader, FiZap } from "react-icons/fi";
import { Button, Input, Label } from "@/components/ui/index.js";
import { ASSESSMENT_LIMITS } from "@/config/assessmentRules.js";
import { cn } from "@/lib/cn.js";
import { card, iconBadge, statusTone } from "@/lib/ui.js";
import { explainType, getMaxTotal, getRecommendedTotal, suggestCounts } from "../utils/questionSuggestion.js";
import { getTypeMeta } from "../utils/questionBlockTypes.js";

const toCount = (value, max) => Math.min(max, Math.max(0, Math.floor(Number(value)) || 0));
const sumOf = (counts) => Object.values(counts).reduce((sum, value) => sum + toCount(value, ASSESSMENT_LIMITS.MAX_QUESTIONS), 0);

function CountInput({ className, ...props }) {
  return <Input type="number" inputMode="numeric" hasIcon={false} className={cn("text-center tabular-nums", className)} {...props} />;
}

function Suggestion({ analysis, onUse, disabled }) {
  const id = useId();
  const max = getMaxTotal(analysis);
  const [counts, setCounts] = useState(() => suggestCounts(getRecommendedTotal(analysis), analysis));
  /** What is being typed as the total. Otherwise the total is the sum of the types. */
  const [draftTotal, setDraftTotal] = useState(null);
  const total = sumOf(counts);

  const changeTotal = (value) => {
    setDraftTotal(value);
    const next = toCount(value, max);
    if (next > 0) setCounts(suggestCounts(next, analysis));
  };
  const use = () =>
    onUse(Object.fromEntries(Object.entries(counts).map(([type, value]) => [type, toCount(value, ASSESSMENT_LIMITS.MAX_QUESTIONS)])));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <Label htmlFor={`${id}-total`} className="mb-0">
          Total questions
        </Label>
        <div className="w-24">
          <CountInput
            id={`${id}-total`}
            min={1}
            max={max}
            value={draftTotal ?? total}
            aria-describedby={`${id}-max`}
            onChange={(event) => changeTotal(event.target.value)}
            onBlur={() => setDraftTotal(null)}
            disabled={disabled}
          />
        </div>
        <p id={`${id}-max`} className="text-xs text-muted-foreground text-pretty">
          Up to {max} without using a part of the content twice
        </p>
      </div>

      <ul className="grid gap-3 @lg:grid-cols-2">
        {Object.entries(counts).map(([type, count]) => {
          const { label, barClass } = getTypeMeta(type);
          return (
            <li key={type} className="flex items-center gap-3 rounded-xl border border-border bg-input/60 px-4 py-3">
              <span className={cn("h-2.5 w-2.5 shrink-0 rounded-full", barClass)} aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <Label htmlFor={`${id}-${type}`} className="mb-0">
                  {label}
                </Label>
                <p id={`${id}-${type}-why`} className="text-xs text-muted-foreground text-pretty">
                  {explainType(type, analysis)}
                </p>
              </div>
              <div className="w-20 shrink-0">
                <CountInput
                  id={`${id}-${type}`}
                  min={0}
                  max={ASSESSMENT_LIMITS.MAX_QUESTIONS}
                  value={count}
                  aria-describedby={`${id}-${type}-why`}
                  onChange={(event) => setCounts((prev) => ({ ...prev, [type]: event.target.value }))}
                  onBlur={() => setCounts((prev) => ({ ...prev, [type]: toCount(prev[type], ASSESSMENT_LIMITS.MAX_QUESTIONS) }))}
                  disabled={disabled}
                />
              </div>
            </li>
          );
        })}
      </ul>

      <div className="flex flex-col gap-3 @lg:flex-row @lg:items-center @lg:justify-between">
        <p className="text-xs text-muted-foreground text-pretty">
          A starting point, counted from the text without AI. It replaces your question blocks, and you can undo it.
        </p>
        <Button type="button" onClick={use} disabled={disabled || total === 0} className="w-full shrink-0 @lg:w-auto">
          <FiCheck aria-hidden="true" />
          <span>
            Use these {total} {total === 1 ? "question" : "questions"}
          </span>
        </Button>
      </div>
    </div>
  );
}

/** Suggests how many questions of each type the linked content supports. */
export default function SuggestedQuestions({
  /** What all checked links offer together, or null. */
  analysis,
  uncheckedCount,
  isChecking,
  /** Questions in the blocks now. */
  questionCount,
  onAnalyse,
  onUse,
  disabled = false,
}) {
  if (!analysis?.parts && uncheckedCount === 0 && !isChecking) return null;
  const isTooMany = analysis?.parts > 0 && uncheckedCount === 0 && !isChecking && questionCount > analysis.parts;

  return (
    <section aria-labelledby="suggested-questions-title" className={cn(card, "@container", "shadow-2xl overflow-hidden")}>
      <div className="flex items-center gap-3 border-b border-border bg-input px-6 py-4">
        <div className={cn("p-2.5 rounded-xl", iconBadge)}>
          <FiZap className="text-white text-base" aria-hidden="true" />
        </div>
        <div>
          <h2 id="suggested-questions-title" className="text-xl font-bold text-foreground text-balance">
            Suggested Questions
          </h2>
          <p role="status" className="text-xs text-muted-foreground text-pretty">
            {analysis?.parts > 0
              ? `Your links have ${analysis.parts} usable ${analysis.parts === 1 ? "part" : "parts"}, each enough for one question`
              : isChecking
                ? "Reading your links…"
                : "See how many questions your links have enough content for"}
          </p>
        </div>
      </div>

      <div className="space-y-5 p-6 sm:p-8">
        {uncheckedCount > 0 && (
          <Button type="button" variant="secondary" onClick={onAnalyse} disabled={disabled || isChecking} className="w-full sm:w-auto">
            {analysis?.parts > 0 ? `Analyse ${uncheckedCount} more ${uncheckedCount === 1 ? "link" : "links"}` : "Analyse links"}
          </Button>
        )}
        {isChecking && (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <FiLoader className="shrink-0 animate-spin motion-reduce:animate-none" aria-hidden="true" />
            Counting what your links offer…
          </p>
        )}
        {analysis?.parts > 0 && (
          // Other content starts a new suggestion.
          <Suggestion key={JSON.stringify(analysis)} analysis={analysis} onUse={onUse} disabled={disabled} />
        )}
        {isTooMany && (
          <p className={cn("flex items-start gap-2.5 rounded-xl border px-3.5 py-2.5 text-sm text-pretty", statusTone.warning)}>
            <FiAlertTriangle className="mt-0.5 shrink-0" aria-hidden="true" />
            Your question blocks ask for {questionCount} questions, but your links have enough text for about {analysis.parts}.
            Some questions will be written from the same text.
          </p>
        )}
      </div>
    </section>
  );
}
