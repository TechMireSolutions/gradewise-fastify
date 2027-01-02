import { toCsv } from "./exportCsv.js";
import { formatDate } from "./formatDate.js";

/** Wording and geometry of the analytics pages. The figures themselves come from the server. */

export const PERIODS = [
  { value: "all", label: "All time" },
  { value: "30d", label: "Last 30 days" },
  { value: "90d", label: "Last 90 days" },
  { value: "365d", label: "Last 12 months" },
];

/** A dash stands for "not known", which is not the same as 0%. */
export const formatPercent = (value) => (value == null ? "—" : `${value}%`);

const toOneDecimal = (value) => Math.round(value * 10) / 10;

/** An average of several results, with at most one decimal. A student's own result keeps both of its own. */
export const formatAverage = (value) => formatPercent(value == null ? null : toOneDecimal(value));

const MONTH = { month: "short", year: "numeric", day: undefined, timeZone: "UTC" };

/** Points for `ProgressChart` from the server's `[{ month: "2027-01", average, completed }]`. Months without results keep their gap. */
export const toMonthPoints = (progress = []) =>
  progress.map(({ month, average, completed }) => {
    const [year, number] = month.split("-").map(Number);
    return {
      x: year * 12 + number,
      label: formatDate(`${month}-01T00:00:00Z`, MONTH),
      value: toOneDecimal(average),
      detail: `${completed} finished`,
    };
  });

const MAX_RESULT_POINTS = 30;

/** Points for `ProgressChart` from a student's results, which arrive newest first. */
export const toResultPoints = (results = []) =>
  results
    .filter(({ percentage }) => percentage != null)
    .slice(0, MAX_RESULT_POINTS)
    .reverse()
    .map(({ title, percentage, completedAt }, index) => ({ x: index, label: formatDate(completedAt), value: percentage, detail: title }));

const MARGIN = { top: 12, right: 20, bottom: 28, left: 44 };
const LABEL_WIDTH = 90;

/** Where everything of the chart goes, in pixels. `points` need an increasing `x` and a `value` from 0 to 100. */
export function getChartGeometry(points, width, height) {
  const innerWidth = Math.max(0, width - MARGIN.left - MARGIN.right);
  const innerHeight = height - MARGIN.top - MARGIN.bottom;
  const first = points[0]?.x ?? 0;
  const span = (points.at(-1)?.x ?? 0) - first;
  const toY = (value) => MARGIN.top + innerHeight * (1 - value / 100);
  const placed = points.map((point) => ({
    ...point,
    cx: MARGIN.left + (span === 0 ? innerWidth / 2 : (innerWidth * (point.x - first)) / span),
    cy: toY(point.value),
  }));
  // The newest is always named. Others are named when there is room between them.
  const named = [];
  for (const point of placed.toReversed()) {
    if (named.length === 0 || named.at(-1).cx - point.cx >= LABEL_WIDTH) named.push(point);
  }
  return {
    points: placed,
    path: placed.map(({ cx, cy }, index) => `${index === 0 ? "M" : "L"}${cx.toFixed(1)},${cy.toFixed(1)}`).join(""),
    gridLines: [0, 50, 100].map((value) => ({ value, y: toY(value) })),
    labels: named.reverse(),
    left: MARGIN.left,
    right: MARGIN.left + innerWidth,
    top: MARGIN.top,
    bottom: MARGIN.top + innerHeight,
  };
}

/** The point nearest to a horizontal position. */
export const findNearest = (points, x) =>
  points.reduce((nearest, point, index) => (Math.abs(point.cx - x) < Math.abs(points[nearest].cx - x) ? index : nearest), 0);

/** `columns` as in `AnalyticsTable`: `header` and `value(row)`. */
export const buildTableCsv = (columns, rows) =>
  toCsv([columns.map(({ header }) => header), ...rows.map((row) => columns.map(({ value }) => value(row) ?? ""))]);

const number = (header, key) => ({ header, value: (row) => row[key], isNumber: true });
/** The columns that every table of results ends with. The pass rate goes when no row has one: most assessments have no pass mark. */
export const FIGURE_COLUMNS = [
  number("Finished", "completed"),
  { ...number("Average", "average"), render: ({ average }) => formatAverage(average) },
  { ...number("Pass rate", "passRate"), render: ({ passRate }) => formatPercent(passRate), isHiddenWhenEmpty: true },
];
export const STUDENT_COUNT_COLUMN = number("Students", "studentCount");
