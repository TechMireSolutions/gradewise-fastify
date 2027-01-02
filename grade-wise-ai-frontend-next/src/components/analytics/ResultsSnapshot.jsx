import Link from "next/link";
import { FaArrowRight } from "react-icons/fa";
import { sectionLink } from "@/lib/ui.js";
import { DashboardSectionCard } from "@/components/dashboard/shared/index.js";
import { formatAverage, formatPercent } from "@/utils/analytics.js";
import ProgressChart from "./ProgressChart.jsx";

/**
 * Average and progress for a dashboard, with a link to the whole page. Nothing without results:
 * the dashboard is not the place for an empty chart, and it works without this.
 */
export default function ResultsSnapshot({ title, figures, points, chart, href, linkText = "All analytics" }) {
  if (!figures?.completed) return null;
  const facts = [
    ["Average", formatAverage(figures.average)],
    // Most assessments have no pass mark.
    ...(figures.passRate == null ? [] : [["Pass rate", formatPercent(figures.passRate)]]),
    ["Finished assessments", figures.completed],
  ];
  return (
    <DashboardSectionCard
      title={title}
      actions={
        <Link href={href} className={sectionLink}>
          {linkText}
          <FaArrowRight className="size-3 rtl:rotate-180" aria-hidden="true" />
        </Link>
      }
    >
      <div className="grid gap-6 lg:grid-cols-[12rem_1fr]">
        <dl className="grid auto-cols-fr grid-flow-col gap-4 lg:grid-flow-row lg:content-start lg:gap-6">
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
