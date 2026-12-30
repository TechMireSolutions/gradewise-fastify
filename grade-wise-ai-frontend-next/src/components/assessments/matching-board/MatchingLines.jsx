import { buildBezierPath, getPairColor } from "@/utils/matchingBoardUtils.js";

/** The lines between matched cards, and the dashed one that follows a drag. */
export default function MatchingLines({ lineCoords, dragState, isPreview }) {
  return (
    <svg
      className="pointer-events-none absolute inset-0 h-full w-full overflow-visible z-10"
      aria-hidden="true"
    >
      {lineCoords.map((line) => {
        const resultColor = line.isCorrect ? "#22c55e" : "#ef4444";
        const color = isPreview ? resultColor : getPairColor(line.leftIdx);
        return (
          <g key={line.leftIdx}>
            <path
              d={buildBezierPath(line.x1, line.y1, line.x2, line.y2)}
              fill="none"
              stroke={color}
              strokeWidth={2.75}
              strokeLinecap="round"
              opacity={isPreview ? 0.9 : 0.95}
            />
            <circle cx={line.x1} cy={line.y1} r={4} fill={color} />
            <circle cx={line.x2} cy={line.y2} r={4} fill={color} />
          </g>
        );
      })}

      {dragState && (
        <g>
          <path
            d={buildBezierPath(
              dragState.startX,
              dragState.startY,
              dragState.currX,
              dragState.currY
            )}
            fill="none"
            stroke={getPairColor(dragState.leftIdx)}
            strokeWidth={2.75}
            strokeDasharray="6 4"
            strokeLinecap="round"
          />
          <circle
            cx={dragState.startX}
            cy={dragState.startY}
            r={5}
            fill={getPairColor(dragState.leftIdx)}
          />
        </g>
      )}
    </svg>
  );
}
