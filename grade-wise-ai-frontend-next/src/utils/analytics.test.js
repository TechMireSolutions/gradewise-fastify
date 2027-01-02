import test from "node:test";
import assert from "node:assert/strict";
import { buildTableCsv, FIGURE_COLUMNS, findNearest, formatAverage, formatPercent, getChartGeometry, toMonthPoints, toResultPoints } from "./analytics.js";

test("an unknown percentage is a dash, and zero is not", () => {
  assert.deepEqual([null, undefined, 0, 61.67].map(formatPercent), ["—", "—", "0%", "61.67%"]);
});

test("an average has at most one decimal, and an unknown one is a dash", () => {
  assert.deepEqual([null, 0, 41.89, 50, 99.96].map(formatAverage), ["—", "0%", "41.9%", "50%", "100%"]);
  assert.equal(toMonthPoints([{ month: "2026-12", average: 41.89, completed: 2 }])[0].value, 41.9);
});

test("months keep the gap of those without results, over the end of a year too", () => {
  const points = toMonthPoints([
    { month: "2026-11", average: 50, completed: 2 },
    { month: "2027-02", average: 70, completed: 1 },
  ]);
  assert.equal(points[1].x - points[0].x, 3);
  assert.deepEqual(points.map(({ label, value, detail }) => [label, value, detail]), [
    ["Nov 2026", 50, "2 finished"],
    ["Feb 2027", 70, "1 finished"],
  ]);
});

test("a student's results become points, oldest first and without those still being graded", () => {
  const result = (title, percentage) => ({ title, percentage, completedAt: "2027-01-04T10:00:00Z" });
  const points = toResultPoints([result("New", 90), result("Waiting", null), result("Old", 0)]);
  assert.deepEqual(points.map(({ x, detail, value }) => [x, detail, value]), [[0, "Old", 0], [1, "New", 90]]);
  assert.deepEqual(toResultPoints(undefined), []);
});

test("the chart puts 100% at the top and the newest point at the right edge", () => {
  const chart = getChartGeometry([{ x: 0, value: 0 }, { x: 1, value: 100 }], 400, 200);
  const [first, last] = chart.points;
  assert.deepEqual([first.cy, last.cy], [chart.bottom, chart.top]);
  assert.deepEqual([first.cx, last.cx], [chart.left, chart.right]);
  assert.equal(findNearest(chart.points, chart.right - 5), 1);
});

test("date labels never crowd, and the newest is always named", () => {
  const points = Array.from({ length: 30 }, (_, x) => ({ x, value: 50 }));
  const { labels } = getChartGeometry(points, 375, 200);
  assert.equal(labels.at(-1).x, 29);
  assert.ok(labels.length >= 2 && labels.length <= 4);
});

test("a table's CSV has plain numbers, and empty cells for what is unknown", () => {
  const columns = [{ header: "Class", value: ({ name }) => name }, ...FIGURE_COLUMNS];
  assert.equal(buildTableCsv(columns, [{ name: "9-A", completed: 3, average: 71.5, passRate: null }]), "Class,Finished,Average,Pass rate\n9-A,3,71.5,");
});
