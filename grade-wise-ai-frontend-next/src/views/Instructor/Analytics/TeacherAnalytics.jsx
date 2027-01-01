"use client";

import { useState } from "react";
import Link from "next/link";
import { FaClipboardList } from "react-icons/fa";
import { page, pageInner } from "@/lib/ui.js";
import MainLandmark from "@/components/layout/MainLandmark.jsx";
import PageHeader from "@/components/layout/PageHeader.jsx";
import AnalyticsContent from "@/components/analytics/AnalyticsContent.jsx";
import { FilterRow, FilterSelect, PeriodSelect } from "@/components/analytics/AnalyticsFilters.jsx";
import { Button } from "@/components/ui/index.js";
import { useTeacherSummary } from "@/hooks/useAnalytics.js";
import { useMyInstitutes } from "@/hooks/useInstitutes.js";
import TeacherTables from "./components/TeacherTables.jsx";

/** The teacher's own assessments only. Whoever runs an institute finds all of it on the institute's page. */
export default function TeacherAnalytics() {
  const { institutes } = useMyInstitutes();
  const [source, setSource] = useState("all");
  const [period, setPeriod] = useState("all");
  const query = useTeacherSummary(source, period);

  return (
    <div className={page}>
      <MainLandmark className={pageInner}>
        <PageHeader
          eyebrow="Instructor Portal"
          title="Analytics"
          description="How students do in the assessments you wrote. The latest attempt of each student counts."
        >
          <Button asChild variant="secondary">
            <Link href="/instructor/assessments/analytics">
              <FaClipboardList aria-hidden="true" />
              Results by assessment
            </Link>
          </Button>
        </PageHeader>
        <FilterRow>
          {institutes.length > 0 && (
            <FilterSelect
              label="Assessments"
              value={source}
              onChange={setSource}
              options={[
                { value: "all", label: "All my assessments" },
                { value: "private", label: "Private" },
                ...institutes.map(({ id, name }) => ({ value: `institute-${id}`, label: name })),
              ]}
            />
          )}
          <PeriodSelect value={period} onChange={setPeriod} />
        </FilterRow>
        <AnalyticsContent query={query} emptyText="Averages appear here once students finish your assessments.">
          {(summary) => <TeacherTables summary={summary} />}
        </AnalyticsContent>
      </MainLandmark>
    </div>
  );
}
