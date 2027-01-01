import { panel } from "@/lib/ui.js";
import { cn } from "@/lib/cn.js";
import MarkingCriteria from "@/components/assessments/MarkingCriteria.jsx";
import { describeMarking, getMarkingText, mergeMarkingRules } from "@/utils/markingRules.js";

/** How each type of question is marked, for the start page. */
export default function ExamMarkingRules({ rules, language }) {
  const merged = mergeMarkingRules(rules);
  if (merged.length === 0) return null;
  const text = getMarkingText(language);

  return (
    <section aria-labelledby="marking-title" className={cn(panel, "space-y-3")}>
      <div>
        <h2 id="marking-title" className="text-base font-semibold text-foreground">{text.title}</h2>
        <p className="text-sm text-muted-foreground text-pretty">{text.intro}</p>
      </div>
      <ul className="divide-y divide-border">
        {merged.map(({ key, questionCount, ...rule }) => {
          const { typeName, marks, penalty, notes, criteria } = describeMarking(rule, language);
          const figures = [
            [text.questions, questionCount],
            [text.marksEach, marks],
            penalty > 0 && [text.wrongAnswer, `−${penalty}`],
          ].filter(Boolean);
          return (
            <li key={key} className="space-y-1 py-3 last:pb-0">
              <h3 className="text-sm font-semibold text-foreground">{typeName}</h3>
              <dl className="flex flex-wrap gap-x-5 gap-y-1 text-sm">
                {figures.map(([label, value]) => (
                  <div key={label} className="flex gap-1.5">
                    <dt className="text-muted-foreground">{label}:</dt>
                    <dd dir="ltr" className="font-medium text-foreground tabular-nums">{value}</dd>
                  </div>
                ))}
              </dl>
              {notes.map((note) => (
                <p key={note} className="text-sm text-secondary-foreground text-pretty">{note}</p>
              ))}
              <MarkingCriteria criteria={criteria} intro={text.criteria} />
            </li>
          );
        })}
      </ul>
    </section>
  );
}
