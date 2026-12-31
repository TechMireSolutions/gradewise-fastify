import { focusRing } from "@/lib/ui.js";
import { cn } from "@/lib/cn.js";
import { toPlainText } from "@/utils/plainMath.js";
import FormulaText from "../FormulaText.jsx";

/** The point on a card where its line attaches. `pairColor` is unset in the answer preview. */
function ConnectorDot({ dotRef, side, isActive, isMatched, pairColor, isCorrect }) {
  const usesPairColor = isMatched && Boolean(pairColor);
  let tone = "border-indigo-400/70 bg-background";
  if (isActive) tone = "border-indigo-300 bg-indigo-500 scale-125";
  else if (usesPairColor) tone = "";
  else if (isMatched) tone = isCorrect ? "border-emerald-300 bg-emerald-500" : "border-rose-300 bg-rose-500";

  return (
    <span
      ref={dotRef}
      style={usesPairColor ? { backgroundColor: pairColor, borderColor: pairColor } : undefined}
      className={cn(
        "absolute top-1/2 -translate-y-1/2 h-4 w-4 sm:h-3.5 sm:w-3.5 rounded-full border-2 transition z-20 touch-none",
        side === "left" ? "-left-2" : "-right-2",
        tone
      )}
    />
  );
}

/** A matched card's colors: right or wrong in the preview, neutral during an exam. */
function getMatchedTone(isPreview, isCorrect) {
  if (!isPreview) return "border-indigo-500/50 bg-indigo-500/10";
  return isCorrect ? "border-emerald-500/50 bg-emerald-500/10" : "border-rose-500/50 bg-rose-500/10";
}

/** Makes Enter and Space work like a click. */
const onActivate = (action) => (event) => {
  if (event.key === "Enter" || event.key === " ") {
    event.preventDefault();
    action();
  }
};

/** A Column A card: drag it, or select it and then pick its match. */
export function LeftMatchCard({
  number,
  text,
  columnLabel,
  removeMatchLabel,
  isRTL,
  isPreview,
  isSelected,
  isDragging,
  isMatched,
  isCorrect,
  pairColor,
  dotRef,
  onPointerDown,
  onToggle,
  onClear,
}) {
  const isActive = isDragging || isSelected;
  return (
    <div
      role="button"
      tabIndex={0}
      aria-pressed={isSelected}
      aria-label={`${columnLabel} ${number}: ${toPlainText(text)}`}
      onPointerDown={onPointerDown}
      onKeyDown={onActivate(onToggle)}
      className={cn(
        "relative flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5 sm:gap-2 rounded-xl border p-2.5 sm:p-3 min-h-11 transition touch-pan-y cursor-grab active:cursor-grabbing",
        focusRing,
        isActive
          ? "border-indigo-400 bg-indigo-500/15 ring-1 ring-indigo-400/40"
          : isMatched
            ? getMatchedTone(isPreview, isCorrect)
            : "border-border bg-input hover:border-indigo-500/40 hover:bg-surface-elevated"
      )}
    >
      <div className="flex items-start gap-2 min-w-0">
        <span className="font-semibold text-muted-foreground tabular-nums text-sm">
          {number}.
        </span>
        <span className="text-xs sm:text-sm text-secondary-foreground break-words">
          <FormulaText text={text} />
        </span>
      </div>

      {isMatched && (
        <button
          type="button"
          onPointerDown={(e) => e.stopPropagation()}
          onKeyDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            onClear();
          }}
          title={removeMatchLabel}
          aria-label={`${removeMatchLabel} ${number}`}
          className={cn(
            "shrink-0 self-end sm:self-auto -my-1.5 sm:my-0 min-h-11 min-w-11 -me-1.5 flex items-center justify-center rounded-xl text-xs font-medium text-muted-foreground hover:bg-black/15 dark:hover:bg-white/10 hover:text-foreground cursor-pointer",
            focusRing
          )}
        >
          ✕
        </button>
      )}

      <ConnectorDot
        dotRef={dotRef}
        side={isRTL ? "left" : "right"}
        isActive={isActive}
        isMatched={isMatched}
        pairColor={pairColor}
        isCorrect={isCorrect}
      />
    </div>
  );
}

/** A Column B card, which receives a match. */
export function RightMatchCard({
  letter,
  text,
  columnLabel,
  isRTL,
  isPreview,
  isHovered,
  canReceive,
  isMatched,
  isCorrect,
  pairColor,
  cardRef,
  dotRef,
  onSelect,
}) {
  return (
    <div
      ref={cardRef}
      role="button"
      tabIndex={0}
      aria-label={`${columnLabel} ${letter}: ${toPlainText(text)}`}
      onClick={onSelect}
      onKeyDown={onActivate(onSelect)}
      className={cn(
        "relative flex items-center gap-2 rounded-xl border p-2.5 sm:p-3 min-h-11 transition cursor-pointer",
        focusRing,
        isHovered
          ? "border-indigo-400 bg-indigo-500/20 ring-1 ring-indigo-400/50 scale-[1.01]"
          : isMatched
            ? getMatchedTone(isPreview, isCorrect)
            : canReceive
              ? "border-border bg-input hover:border-indigo-400/60 hover:bg-indigo-500/10"
              : "border-border bg-input hover:border-border/80"
      )}
    >
      <ConnectorDot
        dotRef={dotRef}
        side={isRTL ? "right" : "left"}
        isActive={isHovered}
        isMatched={isMatched}
        pairColor={pairColor}
        isCorrect={isCorrect}
      />

      <div className="flex items-start gap-2 min-w-0 ps-1">
        <span className="font-semibold text-muted-foreground tabular-nums text-sm">
          {letter}.
        </span>
        <span className="text-xs sm:text-sm text-secondary-foreground break-words">
          <FormulaText text={text} />
        </span>
      </div>
    </div>
  );
}
