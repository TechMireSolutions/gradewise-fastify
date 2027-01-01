"use client";

import { useEffect, useId, useRef, useState } from "react";
import { focusRing } from "@/lib/ui.js";
import { cn } from "@/lib/cn.js";
import { findNearest, formatPercent, getChartGeometry } from "@/utils/analytics.js";

const HEIGHT = 220;
const ARROWS = { ArrowLeft: -1, ArrowRight: 1 };

/** The width of the box it is in, so that text keeps its size on every screen. */
function useWidth() {
  const ref = useRef(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(Math.round(entry.contentRect.width)));
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);
  return [ref, width];
}

/**
 * One line of percentages over time. `points` are `{ x, label, value, detail }`, oldest first.
 * Point at it, or use the arrow keys, for the exact values. The table below has them all.
 */
export default function ProgressChart({ points, label, firstColumn = "Date", detailColumn }) {
  if (points.length < 2) {
    return (
      <p className="text-sm text-muted-foreground text-pretty">
        The progress line appears once there are results from {firstColumn === "Month" ? "two months" : "two assessments"}.
      </p>
    );
  }
  return <LineChart points={points} label={label} firstColumn={firstColumn} detailColumn={detailColumn} />;
}

/** Apart from `ProgressChart`, because measuring the width needs the box to be there from the start. */
function LineChart({ points, label, firstColumn, detailColumn }) {
  const [boxRef, width] = useWidth();
  const [active, setActive] = useState(null);
  const hintId = useId();

  const chart = getChartGeometry(points, width, HEIGHT);
  const last = chart.points.at(-1);
  const shown = active === null ? null : chart.points[Math.min(active, chart.points.length - 1)];

  const handleKeyDown = (event) => {
    const step = ARROWS[event.key];
    if (!step) return;
    event.preventDefault();
    setActive((index) => Math.min(points.length - 1, Math.max(0, (index ?? points.length) + step)));
  };

  return (
    <div>
      <div
        ref={boxRef}
        role="group"
        aria-label={label}
        aria-describedby={hintId}
        tabIndex={0}
        onKeyDown={handleKeyDown}
        onBlur={() => setActive(null)}
        onPointerMove={(event) => setActive(findNearest(chart.points, event.clientX - event.currentTarget.getBoundingClientRect().left))}
        onPointerLeave={() => setActive(null)}
        className={cn("relative rounded-lg", focusRing)}
        style={{ height: HEIGHT }}
      >
        <span id={hintId} className="sr-only">
          From {formatPercent(points[0].value)} to {formatPercent(last.value)}. Use the left and right arrow keys to read each value.
        </span>
        {width > 0 && (
          <svg width={width} height={HEIGHT} aria-hidden="true" className="block">
            {chart.gridLines.map(({ value, y }) => (
              <g key={value}>
                <line x1={chart.left} x2={chart.right} y1={y} y2={y} className="stroke-border" />
                <text x={chart.left - 8} y={y} dy="0.32em" textAnchor="end" className="fill-muted-foreground text-xs tabular-nums">
                  {value}%
                </text>
              </g>
            ))}
            {chart.labels.map((point) => (
              <text key={point.x} x={point.cx} y={HEIGHT - 6} textAnchor={point === last ? "end" : "middle"} dx={point === last ? 16 : 0} className="fill-muted-foreground text-xs">
                {point.label}
              </text>
            ))}
            {shown && <line x1={shown.cx} x2={shown.cx} y1={chart.top} y2={chart.bottom} className="stroke-border-strong" />}
            <path d={chart.path} fill="none" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" className="stroke-primary" />
            {(shown ? [last, shown] : [last]).map((point, index) => (
              <circle key={index} cx={point.cx} cy={point.cy} r={5} strokeWidth={2} className="fill-primary stroke-card" />
            ))}
          </svg>
        )}
        <div role="status">
          {shown && (
            <div
              className={cn(
                "pointer-events-none absolute top-0 max-w-56 rounded-lg border border-border bg-surface-elevated px-3 py-2 text-xs shadow-md",
                shown.cx > width / 2 ? "-translate-x-full" : ""
              )}
              style={{ left: shown.cx + (shown.cx > width / 2 ? -12 : 12) }}
            >
              <span className="block text-sm font-medium text-foreground tabular-nums">{formatPercent(shown.value)}</span>
              <span className="block text-secondary-foreground">{shown.label}</span>
              <bdi className="block truncate text-muted-foreground">{shown.detail}</bdi>
            </div>
          )}
        </div>
      </div>
      <details className="mt-2 text-sm">
        <summary className={cn("inline-flex min-h-11 cursor-pointer items-center text-muted-foreground hover:text-foreground", focusRing)}>
          Show as a table
        </summary>
        <table className="w-full max-w-lg border-collapse text-start tabular-nums">
          <thead>
            <tr className="text-xs text-muted-foreground">
              {[firstColumn, detailColumn, "Percent"].map((header) => (
                <th key={header} scope="col" className="py-2 pe-4 text-start font-medium">
                  {header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {points.map((point) => (
              <tr key={point.x}>
                <td className="py-2 pe-4 whitespace-nowrap">{point.label}</td>
                <td className="py-2 pe-4 break-words">
                  <bdi>{point.detail}</bdi>
                </td>
                <td className="py-2">{formatPercent(point.value)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}
