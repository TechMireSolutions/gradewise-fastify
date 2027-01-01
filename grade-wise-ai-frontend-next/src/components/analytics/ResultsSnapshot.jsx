import Link from "next/link";
import { FaArrowRight, FaChartLine } from "react-icons/fa";
import { cn } from "@/lib/cn.js";
import { focusRing } from "@/lib/ui.js";
import { DashboardSectionCard } from "@/components/dashboard/shared/index.js";
import { formatPercent } from "@/utils/analytics.js";
import ProgressChart from "./ProgressChart.jsx";

/**
 * Average and progress for a dashboard, with a link to the whole page. Nothing without results:
 * the dashboard is not the place for an empty chart, and it works without this.
 */
export default function ResultsSnapshot({ title, figures, points, chart, href, linkText = "All analytics" }) {
  if (!figures?.completed) return null;
  const facts = [
    ["Average", formatPercent(figures.average)],
    ["Pass rate", formatPercent(figures.passRate)],
    ["Finished assessments", figures.completed],
  ];
  return (
    <DashboardSectionCard
      title={title}
      icon={FaChartLine}
      actions={
        <Link href={href} className={cn("inline-flex min-h-11 items-center gap-2 rounded-lg text-sm font-medium text-primary hover:underline", focusRing)}>
          {linkText}
          <FaArrowRight className="size-3 rtl:rotate-180" aria-hidden="true" />
        </Link>
      }
    >
      <div className="grid gap-6 lg:grid-cols-[12rem_1fr]">
        <dl className="grid grid-cols-3 gap-4 lg:grid-cols-1">
          {facts.map(([label, value]) => (
            <div key={label}>
              <dt className="text-sm text-muted-foreground text-pretty">{label}</dt>
              <dd className="mt-0.5 text-xl font-medium text-foreground tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
        <div className="min-w-0">
          <ProgressChart points={points} {...chart} />
        </div>
      </div>
    </DashboardSectionCard>
  );
}
