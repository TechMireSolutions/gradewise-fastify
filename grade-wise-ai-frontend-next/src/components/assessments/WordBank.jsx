import { cn } from "@/lib/cn.js";
import { examTextSmall } from "@/lib/ui.js";
import { toDisplayText } from "@/utils/displayText.js";
import FormulaText from "./FormulaText.jsx";

/** The words that students choose from. Those already in a blank are crossed out. */
export default function WordBank({ words, values, label }) {
  return (
    <div className="mt-4 border-t border-border pt-4">
      <p className={cn("mb-2 text-sm font-medium text-muted-foreground", examTextSmall)}>{label}</p>
      <ul aria-label={label} className="flex flex-wrap justify-center gap-2">
        {words.map((word) => (
          <li
            key={word}
            className={cn(
              "rounded-md border border-border bg-card px-3 py-1.5 text-sm font-medium text-foreground",
              examTextSmall,
              values.includes(word) && "text-muted-foreground line-through"
            )}
          >
            <FormulaText text={toDisplayText(word)} />
          </li>
        ))}
      </ul>
    </div>
  );
}
