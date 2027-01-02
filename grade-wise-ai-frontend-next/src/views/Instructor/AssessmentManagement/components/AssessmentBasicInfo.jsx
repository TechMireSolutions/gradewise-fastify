"use client";

import { detectUrdu } from "@/utils/translations.js";
import { formatDateTime } from "@/utils/formatDate.js";
import { cn } from "@/lib/cn.js";
import { focusRing } from "@/lib/ui.js";

const NO_LIMIT = "No limit";

function describeTimes(assessment) {
  const { opens_at: opensAt, closes_at: closesAt, prepared_count: prepared } = assessment;
  return [
    ["Opens", opensAt ? formatDateTime(opensAt) : NO_LIMIT],
    ["Closes", closesAt ? formatDateTime(closesAt) : NO_LIMIT],
    closesAt && ["At the closing time", assessment.ends_at_close ? "The exam ends for everyone" : "Whoever has started keeps the full time"],
    prepared != null && ["Exams already written", `${prepared} of ${assessment.enrolled_count}. The others are written when their students start.`],
    ["Created", formatDateTime(assessment.created_at)],
    ["Last Updated", formatDateTime(assessment.updated_at)],
  ].filter(Boolean);
}

/** The AI instructions, the links and the times. The title is that of the page. */
export default function AssessmentBasicInfo({ assessment }) {
  if (!assessment) return null;

  return (
    <>
      {assessment.prompt && (
        <section>
          <h2 className="text-lg font-semibold text-foreground">AI instructions</h2>
          <p dir="auto" lang={detectUrdu(assessment.prompt)} className="mt-2 max-w-prose whitespace-pre-line break-words leading-relaxed text-secondary-foreground">
            {assessment.prompt}
          </p>
        </section>
      )}
      {assessment.external_links?.length > 0 && (
        <section>
          <h2 className="text-lg font-semibold text-foreground">Resource Links</h2>
          <ul className="mt-1">
            {assessment.external_links.map((link) => (
              <li key={link}>
                <a
                  href={link}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={cn("inline-flex min-h-11 items-center rounded-lg text-sm font-medium break-all text-primary underline-offset-2 hover:underline", focusRing)}
                >
                  {link}
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}
      <section>
        <h2 className="text-lg font-semibold text-foreground">Timeline</h2>
        <dl className="mt-3 grid grid-cols-1 gap-x-8 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
          {describeTimes(assessment).map(([label, value]) => (
            <div key={label}>
              <dt className="text-sm text-muted-foreground">{label}</dt>
              <dd className="mt-0.5 text-sm font-medium text-foreground tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
      </section>
    </>
  );
}
