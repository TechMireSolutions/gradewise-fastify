import { FiAlertCircle } from "react-icons/fi";
import { cn } from "@/lib/cn.js";
import { focusRing } from "@/lib/ui.js";
import { focusField } from "../utils/focusField.js";

const FIELD_LABELS = {
  title: "Assessment Title",
  maxAttempts: "Number of Attempts",
  opensAt: "Opening date",
  "opensAt-time": "Opening time",
  closesAt: "Closing date",
  "closesAt-time": "Closing time",
  prompt: "AI Directives & Prompt",
  questionBlocks: "Question Blocks",
};

const PASSAGE_FIELDS = {
  passage: "Questions",
  passageSource: "Source",
  passageTitle: "Title",
  passageText: "Text",
  passageInstructions: "AI Instructions",
  passageLength: "Length",
  passagePageFrom: "First PDF Page",
  passagePageTo: "Last PDF Page",
};

function formatErrorLabel(fieldId) {
  if (FIELD_LABELS[fieldId]) return FIELD_LABELS[fieldId];
  const linkMatch = /^external-link-(\d+)$/.exec(fieldId);
  if (linkMatch) return `Resource Link ${Number(linkMatch[1]) + 1}`;
  const passageMatch = /^(passage\w*)-(\d+)$/.exec(fieldId);
  if (passageMatch) return `Passage ${Number(passageMatch[2]) + 1} · ${PASSAGE_FIELDS[passageMatch[1]]}`;
  const blockMatch = /^(questionCount|duration|options|left-count|positiveMarks|negativeMarks|criteria|margin|wordLimit|instructions|pageFrom|pageTo)-(\d+)$/.exec(fieldId);
  if (blockMatch) {
    const names = {
      questionCount: "Questions",
      duration: "Duration",
      options: "Choices",
      "left-count": "Matching Pairs",
      positiveMarks: "Positive Marks",
      negativeMarks: "Negative Marks",
      criteria: "Marking Criteria",
      margin: "Accepted Numbers",
      wordLimit: "Most Words",
      instructions: "AI Instructions",
      pageFrom: "First PDF Page",
      pageTo: "Last PDF Page",
    };
    return `Block ${Number(blockMatch[2]) + 1} · ${names[blockMatch[1]] || blockMatch[1]}`;
  }
  return fieldId;
}

/** Everything that stops the form from being saved, each with a link to its field. */
export default function FormErrorSummary({ errors }) {
  const entries = Object.entries(errors);
  if (entries.length === 0) return null;
  return (
    <div role="alert" className="rounded-lg border border-red-500/30 bg-red-500/10 p-4 space-y-2">
      <div className="flex items-center gap-2 text-sm font-semibold text-red-700 dark:text-red-400">
        <FiAlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>
          Please fix {entries.length} {entries.length === 1 ? "issue" : "issues"} before continuing
        </span>
      </div>
      <ul className="space-y-1">
        {entries.map(([fieldId, message]) => (
          <li key={fieldId}>
            <button
              type="button"
              onClick={() => focusField(fieldId)}
              className={cn(
                "min-h-11 sm:min-h-0 text-start text-xs font-medium text-red-700 dark:text-red-300 underline decoration-red-500/40 underline-offset-2 hover:decoration-red-500 cursor-pointer rounded px-1 py-0.5",
                focusRing
              )}
            >
              <span className="font-semibold">{formatErrorLabel(fieldId)}:</span> {message}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
