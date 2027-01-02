import { formatAverage, formatPercent } from "./analytics.js";
import { describeOwnSubject, describeVerdict } from "./exams.js";
import { formatDate } from "./formatDate.js";
import { sanitizeFileName } from "./paperUtils.js";
import { getReportLabels } from "./reportLabels.js";
import { BLACK, BRAND, createReport, GRAY } from "./reportPage.js";

export const describeResult = ({ percentage, isGrading, isPassed }) => {
  if (isGrading) return "Being graded";
  return `${formatPercent(percentage)}${isPassed == null ? "" : isPassed ? ", passed" : ", failed"}`;
};

/** One line about an exam with several subjects. */
export function describeExam(exam) {
  if (!exam.isReleased) return "Results not released yet";
  const verdict = describeVerdict(exam);
  return [
    `${formatPercent(exam.percentage)} (${exam.score} / ${exam.totalMarks})`,
    exam.rank && `rank ${exam.rank} of ${exam.rankedCount}`,
    exam.classAverage != null && `class average ${formatAverage(exam.classAverage)}`,
    verdict !== "—" && verdict.toLowerCase(),
  ].filter(Boolean).join(", ");
}

/** The tables of the report card as plain text. Exams without a released result are left out. */
export function buildReportCard({ report, instituteName }) {
  const exams = (report.exams ?? []).filter(({ isReleased }) => isReleased);
  return {
    summary: [
      ["Average", formatAverage(report.average)],
      ...(report.passRate == null ? [] : [["Pass rate", formatPercent(report.passRate)]]),
      ["Finished assessments", String(report.completed)],
    ],
    exams: exams.flatMap((exam) => [
      [exam.title, describeExam(exam)],
      ...exam.subjects.map((subject) => [`   ${subject.title}`, describeOwnSubject(exam, subject)]),
    ]),
    results: report.results.map((result) => [
      result.title,
      // On an institute's card every line would repeat the institute.
      instituteName ? result.instructorName : result.instituteName ?? result.instructorName,
      formatDate(result.completedAt),
      describeResult(result),
    ]),
  };
}

/** Saves the report card as a PDF. `instituteName` is for a card with one institute's results only. */
export async function downloadReportCard({ report, instituteName }) {
  const { name = "Student", signInName } = report.student ?? {};
  const { summary, exams, results } = buildReportCard({ report, instituteName });
  const { doc, writeLine, addTable, finish } = await createReport({
    text: [name, instituteName, ...exams.flat(), ...results.flat()].join(" "),
    heading: "Report Card",
  });
  writeLine(name, 43, 16, BLACK);
  const about = [signInName, instituteName].filter(Boolean).join(" - ");
  if (about) writeLine(about, 50, 11, GRAY);
  writeLine(formatDate(new Date()), 56, 11, GRAY);

  let y = addTable({ startY: 62, head: ["All results", ""], body: summary });
  const addSection = (title, table) => {
    if (table.body.length === 0) return;
    // A heading alone at the end of a page would be cut off from its table.
    if (y > 245) {
      doc.addPage();
      y = 5;
    }
    writeLine(title, y + 14, 14, BRAND);
    y = addTable({ startY: y + 19, styles: { overflow: "linebreak", fontSize: 9 }, ...table });
  };
  addSection("Exams", { head: ["Exam and subjects", "Result"], body: exams });
  addSection("Assessments", { head: ["Assessment", instituteName ? "Teacher" : "From", "Date", "Result"], body: results });

  finish(getReportLabels("en"), `Report_Card_${sanitizeFileName(name)}.pdf`);
}
