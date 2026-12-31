import { cn } from "@/lib/cn.js";
import StatusBadge from "@/components/ui/StatusBadge.jsx";

/** What the AI is told for this block only. */
export default function BlockAiNotes({ focus, instructions, className }) {
  return (
    <div className={cn("space-y-2 text-sm", className)}>
      {focus.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {focus.map((note) => (
            <StatusBadge key={note} variant="neutral">
              {note}
            </StatusBadge>
          ))}
        </div>
      )}
      {instructions && (
        <div>
          <p className="text-xs text-muted-foreground">AI instructions</p>
          <p dir="auto" className="whitespace-pre-wrap break-words text-secondary-foreground">
            {instructions}
          </p>
        </div>
      )}
    </div>
  );
}
