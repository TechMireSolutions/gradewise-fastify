import Link from "next/link";
import { cn } from "@/lib/cn.js";
import { focusRing } from "@/lib/ui.js";

/** Columns for a table of assessments. Each title leads to the students' results. */
export const TITLE_COLUMN = {
  header: "Assessment",
  value: ({ title, examTitle }) => (examTitle ? `${title} (${examTitle})` : title),
  render: ({ id, title, examTitle }) => (
    <>
      <Link href={`/instructor/assessments/${id}/analytics`} className={cn("rounded text-primary hover:underline", focusRing)}>
        <bdi>{title}</bdi>
      </Link>
      {examTitle && <bdi className="block text-xs font-normal text-muted-foreground">{examTitle}</bdi>}
    </>
  ),
};

export const TEACHER_COLUMN = { header: "Teacher", value: ({ teacherName }) => teacherName };
export const CLASS_COLUMNS = [
  { header: "Class", value: ({ name }) => name },
  { header: "School year", value: ({ schoolYear }) => schoolYear },
];
export const STUDENT_COLUMN = {
  header: "Student",
  value: ({ name, signInName }) => (signInName ? `${name} (${signInName})` : name),
  render: ({ name, signInName }) => (
    <>
      <bdi>{name}</bdi>
      {signInName && <bdi className="block text-xs font-normal text-muted-foreground">{signInName}</bdi>}
    </>
  ),
};
export const STUDENT_CLASS_COLUMN = { header: "Class", value: ({ className }) => className };
