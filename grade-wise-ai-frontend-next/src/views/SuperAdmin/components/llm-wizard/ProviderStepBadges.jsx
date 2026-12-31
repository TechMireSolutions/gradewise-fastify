import { statusTone } from "@/lib/ui.js";
import { cn } from "@/lib/cn.js";

/** "Step n of 4 · provider · purpose" line above a wizard step's title. */
export default function ProviderStepBadges({ step, provider, purposeLabel }) {
  return (
    <div className="flex flex-wrap items-center gap-2 mb-1">
      <span className="text-xs font-semibold text-primary">
        Step {step} of 4
      </span>
      <span className="text-xs text-muted-foreground">·</span>
      <span className={cn("text-xs font-semibold px-2.5 py-1 rounded-lg whitespace-nowrap", statusTone.neutral)}>
        {provider.name}
      </span>
      <span className="text-xs text-muted-foreground">·</span>
      <span className="text-xs text-muted-foreground font-medium">{purposeLabel}</span>
    </div>
  );
}
