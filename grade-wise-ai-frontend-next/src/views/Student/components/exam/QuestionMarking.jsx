import MarkingCriteria from "@/components/assessments/MarkingCriteria.jsx";
import { describeMarking, getMarkingText } from "@/utils/markingRules.js";

/** What the question on screen is worth and how it is marked. */
export default function QuestionMarking({ question, language }) {
  const text = getMarkingText(language);
  const { marks, penalty, notes, criteria } = describeMarking(question, language);

  return (
    <div className="space-y-1 text-sm text-muted-foreground">
      <dl className="flex flex-wrap gap-x-5 gap-y-1">
        {[[text.marks, marks], penalty > 0 && [text.wrongAnswer, `−${penalty}`]].filter(Boolean).map(([label, value]) => (
          <div key={label} className="flex gap-1.5">
            <dt>{label}:</dt>
            <dd dir="ltr" className="font-semibold text-foreground tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      {notes.map((note) => (
        <p key={note} className="text-pretty">{note}</p>
      ))}
      <MarkingCriteria criteria={criteria} intro={text.criteria} />
    </div>
  );
}
