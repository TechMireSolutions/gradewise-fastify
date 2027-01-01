import MarkingCriteria from "@/components/assessments/MarkingCriteria.jsx";
import { describeMarking, summarizeMarking } from "@/utils/markingRules.js";

/** The marking of a block or a set, to read only. */
export default function MarkingSummary({ marking }) {
  const { marks, penalty, criteria } = describeMarking(marking);
  const rule = criteria.length > 0 ? null : summarizeMarking(marking);
  return (
    <div className="space-y-1 text-sm text-secondary-foreground">
      <p className="tabular-nums">
        {marks} {marks === 1 ? "mark" : "marks"} for each question, {penalty > 0 ? `−${penalty} for a wrong answer` : "no penalty"}
      </p>
      {rule && <p className="text-pretty">{rule}</p>}
      <MarkingCriteria criteria={criteria} intro="Marked on:" />
    </div>
  );
}
