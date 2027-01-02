import { ActionMenu } from "@/components/ui/index.js";
import { cn } from "@/lib/cn.js";
import { iconBadge } from "@/lib/ui.js";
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
import BlockControl, { CONTROL_LOOK, CONTROL_TONES } from "./BlockControl.jsx";

/** A question block's title and totals, with its move, duplicate, collapse and remove buttons. On a phone most are in a menu. */
export default function QuestionBlockHeader({
  index,
  /** Its place among the blocks that it can change places with. */
  isFirst,
  isLast,
  canRemove,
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

  return (
    <div
      className={cn(
        "flex items-center justify-between gap-2 @md:gap-3",
        !collapsed && "pb-2 mb-4 border-b border-border/70 @md:pb-4 @md:mb-5"
      )}
    >
      {/* A larger place to click. The button with the arrow does the same with the keyboard. */}
      <div className={cn("flex min-w-0 flex-1 items-center gap-3", canCollapse && "cursor-pointer")} onClick={canCollapse ? onToggle : undefined}>
        <div className={cn(iconBadge, "@max-md:hidden")}>
          <FiLayers className="text-sm" aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-base font-semibold text-foreground">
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

      <div className="-me-2 flex shrink-0 items-center @md:me-0 @md:gap-1">
        <div className="@md:hidden">
          <ActionMenu
            label={`More actions for question block ${number}`}
            className={cn(CONTROL_LOOK, CONTROL_TONES.neutral)}
            disabled={disabled}
            items={[
              { key: "up", label: "Move up", icon: FiArrowUp, onSelect: () => onMove(index, -1), disabled: isFirst },
              { key: "down", label: "Move down", icon: FiArrowDown, onSelect: () => onMove(index, 1), disabled: isLast },
              { key: "duplicate", label: "Duplicate", icon: FiCopy, onSelect: () => onDuplicate(index), disabled: !canDuplicate },
              { key: "remove", label: "Remove", icon: FiTrash2, onSelect: () => onRemove(index), disabled: !canRemove, tone: "danger" },
            ]}
          />
        </div>

        <div className="contents @max-md:hidden">
          <BlockControl
            icon={FiArrowUp}
            label={`Move question block ${number} up`}
            title="Move up"
            onClick={() => onMove(index, -1)}
            disabled={disabled || isFirst}
          />
          <BlockControl
            icon={FiArrowDown}
            label={`Move question block ${number} down`}
            title="Move down"
            onClick={() => onMove(index, 1)}
            disabled={disabled || isLast}
          />
          <BlockControl
            icon={FiCopy}
            label={`Duplicate question block ${number}`}
            title={canDuplicate ? "Duplicate block" : `Maximum ${ASSESSMENT_LIMITS.MAX_BLOCKS} blocks`}
            onClick={() => onDuplicate(index)}
            disabled={disabled || !canDuplicate}
            tone={CONTROL_TONES.primary}
          />
        </div>

        <BlockControl
          icon={collapsed ? FiChevronDown : FiChevronUp}
          label={`${collapsed ? "Expand" : "Collapse"} question block ${number}`}
          title={!canCollapse ? "Fix the error to collapse this block" : collapsed ? "Expand block" : "Collapse block"}
          aria-expanded={!collapsed}
          onClick={onToggle}
          disabled={!canCollapse}
        />

        <div className="contents @max-md:hidden">
          <BlockControl
            icon={FiTrash2}
            label={`Remove question block ${number}`}
            title={canRemove ? "Remove block" : "Must keep at least one block"}
            tone={CONTROL_TONES.danger}
            onClick={() => onRemove(index)}
            disabled={disabled || !canRemove}
          />
        </div>
      </div>
    </div>
  );
}
