import { cn } from "@/lib/cn.js";
import { card, examTextSmall } from "@/lib/ui.js";
import { Button, StatusBadge } from "@/components/ui/index.js";
import { detectLanguage } from "@/utils/translations.js";
import { describePart } from "../utils/sources.js";

/** Headings are marked with "#" in the stored text, which means nothing to a teacher. */
const toLines = (text) =>
  text.split("\n").map((line) => {
    const heading = /^#{1,6} (.+)/.exec(line)?.[1];
    return { text: heading ?? line, isHeading: Boolean(heading) };
  });

/** One part of a source, with the button that leaves it out of exams or brings it back. */
export default function SourcePart({ part, number, onChoose, disabled }) {
  const { page, text, is_used: isUsed } = part;
  const note = describePart(part);
  const name = `part ${number}`;
  return (
    <li className={cn(card, "space-y-3 p-4 sm:p-5", !isUsed && "border-dashed bg-input shadow-none")}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
          <span>{page ? `Page ${page}` : `Part ${number}`}</span>
          {!isUsed && <StatusBadge variant="neutral">Not used</StatusBadge>}
          {note && <span>{note}</span>}
        </div>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          disabled={disabled}
          aria-label={isUsed ? `Leave out ${name}` : `Bring back ${name}`}
          onClick={() => onChoose([part.id], !isUsed)}
        >
          {isUsed ? "Leave out" : "Bring back"}
        </Button>
      </div>
      <p
        dir="auto"
        lang={detectLanguage(text)}
        className={cn("max-w-prose break-words text-sm", examTextSmall, isUsed ? "text-foreground" : "text-muted-foreground")}
      >
        {toLines(text).map((line, index) => (
          <span key={index} className={cn("block min-h-[1em]", line.isHeading && "font-semibold")}>
            {line.text}
          </span>
        ))}
      </p>
    </li>
  );
}
