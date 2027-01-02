"use client";

import { useState } from "react";
import { FaDownload } from "react-icons/fa";
import { cn } from "@/lib/cn.js";
import { focusRing, tableHead, tableHeadCell, tableHeadCellEnd } from "@/lib/ui.js";
import { DashboardSectionCard } from "@/components/dashboard/shared/index.js";
import { Button, Pagination, SearchField } from "@/components/ui/index.js";
import { buildTableCsv } from "@/utils/analytics.js";
import { downloadCsv } from "@/utils/exportCsv.js";

const PAGE_SIZE = 10;

/**
 * A titled table with search, pages and CSV, hidden when there are no rows. `columns` are
 * `{ header, value(row), render?(row), isNumber?, isHiddenWhenEmpty? }`: `value` is the plain text for
 * the CSV and the search. The first column names the row. `getKey(row)` when rows have no `id`.
 */
export default function AnalyticsTable({ title, subtitle, columns: allColumns, rows, fileName, getKey = (row) => row.id }) {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  if (rows.length === 0) return null;

  // On screen only: the CSV always has the same columns.
  const columns = allColumns.filter(({ value, isHiddenWhenEmpty }) => !isHiddenWhenEmpty || rows.some((row) => value(row) != null));
  const term = search.trim().toLowerCase();
  const textColumns = columns.filter(({ isNumber }) => !isNumber);
  const matches = term
    ? rows.filter((row) => textColumns.some(({ value }) => String(value(row) ?? "").toLowerCase().includes(term)))
    : rows;
  // A filter above the table can shorten the list while a later page is open.
  const current = Math.min(page, Math.max(1, Math.ceil(matches.length / PAGE_SIZE)));
  const shown = matches.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);

  return (
    <DashboardSectionCard
      title={title}
      subtitle={subtitle}
      bodyClassName=""
      actions={
        <>
          {rows.length > PAGE_SIZE && (
            <SearchField
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
              label={`Search in ${title}`}
              className="w-full sm:w-56"
            />
          )}
          {fileName && (
            <Button type="button" variant="secondary" onClick={() => downloadCsv(buildTableCsv(allColumns, matches), fileName)} aria-label={`Download ${title} as CSV`}>
              <FaDownload aria-hidden="true" />
              CSV
            </Button>
          )}
        </>
      }
    >
      <div className={cn("overflow-x-auto", focusRing)} tabIndex={0} role="region" aria-label={title}>
        <table className="w-full border-collapse text-start">
          <thead>
            <tr className={tableHead}>
              {columns.map(({ header, isNumber }) => (
                <th key={header} scope="col" className={isNumber ? tableHeadCellEnd : tableHeadCell}>
                  {header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {shown.map((row) => (
              <tr key={getKey(row)}>
                {columns.map(({ header, value, render, isNumber }, index) => {
                  const content = render ? render(row) : <bdi>{value(row) ?? "—"}</bdi>;
                  if (index === 0) {
                    return (
                      <th key={header} scope="row" className="min-w-40 px-6 py-3 text-start text-sm font-medium text-foreground break-words">
                        {content}
                      </th>
                    );
                  }
                  return (
                    <td key={header} className={cn("px-6 py-3 text-sm text-secondary-foreground", isNumber && "text-end tabular-nums whitespace-nowrap")}>
                      {content}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
        {matches.length === 0 && <p className="px-6 py-6 text-sm text-muted-foreground">Nothing matches your search.</p>}
      </div>
      {matches.length > PAGE_SIZE && (
        <Pagination page={current} pageSize={PAGE_SIZE} total={matches.length} onPageChange={setPage} label={`Pages of ${title}`} />
      )}
    </DashboardSectionCard>
  );
}
