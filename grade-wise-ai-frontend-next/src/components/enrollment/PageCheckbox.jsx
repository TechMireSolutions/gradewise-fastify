import { useEffect, useRef } from "react";

/** Look of every checkbox that ticks a student. */
export const checkbox = "size-5 shrink-0 cursor-pointer accent-primary disabled:cursor-not-allowed";

/** Ticks a whole page of students. `state` comes from `getPageState`. */
export default function PageCheckbox({ state, disabled, onChange }) {
  const ref = useRef(null);
  useEffect(() => {
    // A half-ticked box can only be set from code.
    ref.current.indeterminate = state === "some";
  }, [state]);
  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-4 text-sm font-medium text-foreground">
      <input ref={ref} type="checkbox" checked={state === "all"} disabled={disabled} onChange={() => onChange(state !== "all")} className={checkbox} />
      Select this page
    </label>
  );
}
