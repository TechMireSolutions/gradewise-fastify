import { cn } from "@/lib/cn.js";

/** The product's mark: a tick in the margin of an answer sheet, in one flat color. */
export default function BrandMark({ className = "size-8" }) {
  return (
    <svg viewBox="0 0 32 32" className={cn("shrink-0", className)} aria-hidden="true">
      <rect width="32" height="32" rx="7" className="fill-primary" />
      <path d="M10.5 6v20" className="stroke-primary-foreground" strokeWidth="1.5" strokeOpacity="0.45" />
      <path
        d="M14 17l3.5 3.5L25 12"
        className="stroke-primary-foreground"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    </svg>
  );
}
