import { cn } from "@/lib/cn.js";
import { SAMPLE_ANSWER } from "../constants/homeContent.js";

const MARGIN = "grid grid-cols-[3.5rem_1fr] sm:grid-cols-[4.5rem_1fr]";
const MARGIN_CELL = "border-e border-margin/60 pe-3 text-end text-margin tabular-nums";
const BODY = "ps-4 pe-5 sm:ps-5 sm:pe-7";

/** One example answer as a student gets it back: marks in the margin, reasons beside them. */
export default function MarkedAnswerSheet() {
  const { number, question, answer, points, feedback } = SAMPLE_ANSWER;
  const awarded = points.reduce((sum, point) => sum + point.awarded, 0);
  const max = points.reduce((sum, point) => sum + point.max, 0);

  return (
    <figure>
      <div className="overflow-hidden rounded-xl border border-border bg-card shadow-[0_8px_24px_rgb(0_0_0/0.06)]">
        <div className={MARGIN}>
          <div className={cn(MARGIN_CELL, "pt-6 text-sm text-muted-foreground sm:pt-8")}>{number}.</div>
          <p className={cn(BODY, "pt-6 text-sm font-medium leading-6 text-foreground text-pretty sm:pt-8")}>
            {question} <span className="font-normal text-muted-foreground">({max} marks)</span>
          </p>
        </div>

        <div className={MARGIN}>
          <div className={MARGIN_CELL} />
          <p
            className={cn(
              BODY,
              "my-4 bg-[repeating-linear-gradient(transparent_0_31px,var(--app-border)_31px_32px)] font-display text-xl leading-8 text-primary"
            )}
          >
            {answer}
          </p>
        </div>

        <ul>
          {points.map(({ text, awarded: got, max: outOf }) => (
            <li key={text} className={MARGIN}>
              <span className={cn(MARGIN_CELL, "py-1.5 text-sm font-medium")}>
                {got}/{outOf}
              </span>
              <span className={cn(BODY, "py-1.5 text-sm text-secondary-foreground")}>{text}</span>
            </li>
          ))}
        </ul>

        <div className={MARGIN}>
          <div className={cn(MARGIN_CELL, "pb-6 pt-4 sm:pb-8")}>
            <span className="font-display text-3xl leading-none">
              {awarded}/{max}
            </span>
          </div>
          <p className={cn(BODY, "pb-6 pt-4 text-sm leading-6 text-foreground text-pretty sm:pb-8")}>{feedback}</p>
        </div>
      </div>
      <figcaption className="mt-3 text-sm text-muted-foreground">An example of a marked answer</figcaption>
    </figure>
  );
}
