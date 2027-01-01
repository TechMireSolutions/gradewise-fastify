import { cn } from "@/lib/cn.js";

/** The criteria of short answers, each with its share of the marks and what earns them. */
export default function MarkingCriteria({ criteria, intro }) {
  if (criteria.length === 0) return null;
  const isDescribed = criteria.some(({ description }) => description);
  return (
    <div className="text-sm text-secondary-foreground">
      <p>{intro}</p>
      <ul className={cn("mt-1 flex gap-x-5", isDescribed ? "flex-col gap-y-2" : "flex-wrap gap-y-1")}>
        {criteria.map(({ name, weight, description }) => (
          <li key={name} className="min-w-0">
            <p className="flex min-w-0 gap-1.5">
              <bdi className="min-w-0 break-words">{name}</bdi>
              <span dir="ltr" className="font-medium text-foreground tabular-nums">{weight}%</span>
            </p>
            {description && (
              <p className="text-muted-foreground break-words text-pretty">
                <bdi>{description}</bdi>
              </p>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
