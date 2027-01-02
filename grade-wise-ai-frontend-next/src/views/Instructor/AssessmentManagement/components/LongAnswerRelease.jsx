import { cn } from "@/lib/cn.js";
import { card } from "@/lib/ui.js";
import { LONG_ANSWER_RELEASES } from "@/config/assessmentRules.js";
import { findQuestionType } from "@/config/questionTypes/index.js";
import SettingChoice from "../../Institutes/components/SettingChoice.jsx";

/** Whether students wait for the teacher. Asked only once the assessment has a long answer. */
export default function LongAnswerRelease({ questionBlocks, value, onChange, disabled }) {
  if (!questionBlocks.some(({ questionType }) => findQuestionType(questionType)?.isLongText)) return null;
  return (
    <section className={cn(card, "p-4 sm:p-6")}>
      <SettingChoice
        name="longAnswerRelease"
        legend="When do students see their results?"
        hint="The AI marks long answers, and you can change every mark later. If you review first, the whole result stays hidden and out of all averages until then. This also counts for exams already handed in."
        options={LONG_ANSWER_RELEASES}
        value={value}
        onChange={(release) => onChange({ target: { name: "longAnswerRelease", value: release } })}
        disabled={disabled}
      />
    </section>
  );
}
