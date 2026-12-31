"use client";

import { detectUrdu } from "@/utils/translations.js";
import { iconBadge } from "@/lib/ui.js";
import { formatDateTime } from "@/utils/formatDate.js";
import { FaInfoCircle, FaCalendarAlt, FaLink } from "react-icons/fa";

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

export default function AssessmentBasicInfo({ assessment }) {
  if (!assessment) return null;

  return (
    <>
      {/* Basic Info */}
      <section>
        <div className="flex items-center gap-3 mb-5">
          <div className={iconBadge}>
            <FaInfoCircle className="text-sm" />
          </div>
          <h2 className="text-lg font-semibold text-foreground">Basic Information</h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-input rounded-lg border border-border p-4 sm:p-5">
            <span className="text-xs font-semibold text-muted-foreground">
              Title
            </span>
            <p className="mt-2 font-semibold text-foreground text-base">
              <bdi lang={detectUrdu(assessment.title)}>{assessment.title}</bdi>
            </p>
          </div>
          {assessment.prompt && (
            <div className="bg-input rounded-lg border border-border p-4 sm:p-5">
              <span className="text-xs font-semibold text-muted-foreground">
                Prompt / Directives
              </span>
              <p dir="auto" lang={detectUrdu(assessment.prompt)} className="mt-2 text-secondary-foreground leading-relaxed">
                {assessment.prompt}
              </p>
            </div>
          )}
        </div>
      </section>

      {/* Dates */}
      <div className="border-t border-border" />
      <section>
        <div className="flex items-center gap-3 mb-5">
          <div className={iconBadge}>
            <FaCalendarAlt className="text-sm" />
          </div>
          <h2 className="text-lg font-semibold text-foreground">Timeline</h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {describeTimes(assessment).map(([label, value]) => (
            <div key={label} className="bg-input rounded-lg border border-border p-4">
              <span className="text-xs font-semibold text-muted-foreground">{label}</span>
              <p className="mt-1 text-foreground font-medium text-sm">{value}</p>
            </div>
          ))}
        </div>
      </section>

      {/* External Links */}
      {assessment.external_links?.length > 0 && (
        <>
          <div className="border-t border-border" />
          <section>
            <div className="flex items-center gap-3 mb-5">
              <div className={iconBadge}>
                <FaLink className="text-sm" />
              </div>
              <h2 className="text-lg font-semibold text-foreground">Resource Links</h2>
            </div>
            <div className="space-y-3">
              {assessment.external_links.map((link, i) => (
                <a
                  key={i}
                  href={link}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-3 p-4 bg-input border border-border hover:border-primary/30 rounded-lg transition duration-200 group"
                >
                  <div className="p-2 rounded-lg bg-primary/10 border border-primary/25 flex-shrink-0">
                    <FaLink className="text-primary text-sm" />
                  </div>
                  <span className="text-primary hover:text-primary-hover font-medium text-sm break-all flex-1 transition-colors">
                    {link}
                  </span>
                  <span className="text-muted-foreground text-sm">→</span>
                </a>
              ))}
            </div>
          </section>
        </>
      )}
    </>
  );
}
