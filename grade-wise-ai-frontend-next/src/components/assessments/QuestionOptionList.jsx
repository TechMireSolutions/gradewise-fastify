import { cn } from "@/lib/cn.js";
import { examTextSmall } from "@/lib/ui.js";
import FormulaText from "./FormulaText.jsx";

/** A question's answer options as bullets, for the result reviews. `lang` is the exam's language. */
export default function QuestionOptionList({ options, lang, className, bulletClassName }) {
  return (
    <ul className={cn("space-y-1.5", className)}>
      {options.map((option, index) => (
        <li key={`${option}-${index}`} className="text-sm text-secondary-foreground flex items-start gap-2">
          <span aria-hidden="true" className={cn("mt-0.5", bulletClassName)}>
            •
          </span>
          <span className={cn("break-words", examTextSmall)} dir="auto" lang={lang}>
            <FormulaText text={option} />
          </span>
        </li>
      ))}
    </ul>
  );
}
