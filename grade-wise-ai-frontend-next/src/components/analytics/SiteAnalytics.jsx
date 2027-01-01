"use client";

import { useState } from "react";
import AnalyticsContent from "./AnalyticsContent.jsx";
import { FilterRow, PeriodSelect } from "./AnalyticsFilters.jsx";
import AnalyticsTable from "./AnalyticsTable.jsx";
import { STUDENT_COLUMN } from "./assessmentColumns.jsx";
import { useSiteAnalytics } from "@/hooks/useAnalytics.js";
import { FIGURE_COLUMNS, STUDENT_COUNT_COLUMN } from "@/utils/analytics.js";

const ASSESSMENTS_COLUMN = { header: "Assessments", value: ({ assessments }) => assessments, isNumber: true };
const COLUMNS = [ASSESSMENTS_COLUMN, STUDENT_COUNT_COLUMN, ...FIGURE_COLUMNS];

/** Results of the whole site by institute and teacher, for admins and super admins. */
export default function SiteAnalytics() {
  const [period, setPeriod] = useState("all");
  const query = useSiteAnalytics(period);
  return (
    <>
      <FilterRow>
        <PeriodSelect value={period} onChange={setPeriod} />
      </FilterRow>
      <AnalyticsContent query={query} emptyText="Averages appear here once students finish assessments." showsEmpty={() => true}>
        {({ institutes, teachers }) => (
          <>
            <AnalyticsTable
              title="By institute"
              columns={[{ header: "Institute", value: ({ name }) => name ?? "Private assessments" }, ...COLUMNS]}
              rows={institutes}
              getKey={({ id }) => id ?? "private"}
              fileName="institutes.csv"
            />
            <AnalyticsTable
              title="By teacher"
              subtitle="Everyone who has created an assessment, private ones included"
              columns={[{ ...STUDENT_COLUMN, header: "Teacher" }, ...COLUMNS]}
              rows={teachers}
              fileName="teachers.csv"
            />
          </>
        )}
      </AnalyticsContent>
    </>
  );
}
