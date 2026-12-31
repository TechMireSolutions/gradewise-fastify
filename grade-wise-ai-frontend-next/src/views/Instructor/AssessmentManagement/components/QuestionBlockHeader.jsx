import { cn } from "@/lib/cn.js";
import { focusRing, iconBadge } from "@/lib/ui.js";
import {
  FiArrowDown,
  FiArrowUp,
  FiChevronDown,
  FiChevronUp,
  FiCopy,
  FiLayers,
  FiTrash2,
} from "react-icons/fi";
import { ASSESSMENT_LIMITS } from "@/config/assessmentRules.js";

const CONTROL = "min-h-11 min-w-11 flex items-center justify-center rounded-xl transition";
const NEUTRAL = "text-secondary-foreground hover:text-foreground hover:bg-input cursor-pointer";
const DISABLED = "disabled:opacity-30 disabled:cursor-not-allowed";

function BlockControl({ icon: Icon, label, className, ...props }) {
  return (
    <button type="button" aria-label={label} className={cn(CONTROL, className, focusRing)} {...props}>
      <Icon className="text-base" aria-hidden="true" />
    </button>
  );
}

/** A question block's title and totals, with its move, duplicate, collapse and remove buttons. */
export default function QuestionBlockHeader({
  index,
  totalBlocks,
  typeLabel,
  summary,
  hasError,
  collapsed,
  canCollapse = true,
  onToggle,
  canDuplicate,
  onDuplicate,
  onMove,
  onRemove,
  disabled,
}) {
  const number = index + 1;
  const isSingleBlock = totalBlocks <= 1;

  return (
    <div
      className={cn(
        "flex flex-col @md:flex-row @md:items-center @md:justify-between gap-3",
        !collapsed && "pb-4 mb-5 border-b border-border/70"
      )}
    >
      <div className="flex items-center gap-3 min-w-0">
        <div className={cn("p-2 shrink-0", iconBadge)}>
          <FiLayers className="text-white text-sm" aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-base font-bold text-foreground">
              Block #{number} · {typeLabel}
            </h3>
            {hasError && (
              <span className="inline-flex items-center gap-1 rounded-full border border-red-500/30 bg-red-500/10 px-2 py-0.5 text-[11px] font-semibold text-red-700 dark:text-red-400">
                Needs attention
              </span>
            )}
          </div>
          <p className="text-xs text-muted-foreground tabular-nums">{summary}</p>
        </div>
      </div>

      <div className="flex items-center gap-1 self-end @md:self-auto shrink-0">
        {onMove && (
          <>
            <BlockControl
              icon={FiArrowUp}
              label={`Move question block ${number} up`}
              title="Move up"
              onClick={() => onMove(index, -1)}
              disabled={disabled || index === 0}
              className={cn(NEUTRAL, DISABLED)}
            />
            <BlockControl
              icon={FiArrowDown}
              label={`Move question block ${number} down`}
              title="Move down"
              onClick={() => onMove(index, 1)}
              disabled={disabled || index === totalBlocks - 1}
              className={cn(NEUTRAL, DISABLED)}
            />
          </>
        )}

        {onDuplicate && (
          <BlockControl
            icon={FiCopy}
            label={`Duplicate question block ${number}`}
            title={canDuplicate ? "Duplicate block" : `Maximum ${ASSESSMENT_LIMITS.MAX_BLOCKS} blocks`}
            onClick={() => onDuplicate(index)}
            disabled={disabled || !canDuplicate}
            className={cn("text-indigo-700 dark:text-indigo-300 hover:bg-indigo-500/10 cursor-pointer", DISABLED)}
          />
        )}

        <BlockControl
          icon={collapsed ? FiChevronDown : FiChevronUp}
          label={`${collapsed ? "Expand" : "Collapse"} question block ${number}`}
          title={!canCollapse ? "Fix the error to collapse this block" : collapsed ? "Expand block" : "Collapse block"}
          aria-expanded={!collapsed}
          onClick={onToggle}
          disabled={!canCollapse}
          className={cn(NEUTRAL, DISABLED)}
        />

        <BlockControl
          icon={FiTrash2}
          label={`Remove question block ${number}`}
          title={isSingleBlock ? "Must keep at least one block" : "Remove block"}
          onClick={() => onRemove(index)}
          disabled={disabled || isSingleBlock}
          className={cn(
            "duration-200",
            isSingleBlock
              ? "opacity-30 cursor-not-allowed text-muted-foreground"
              : "text-red-700 dark:text-red-400 hover:bg-red-500/10 active:scale-95 cursor-pointer"
          )}
        />
      </div>
    </div>
  );
}
