/** The results of `results.ts` by assessment, class and student, for teachers and institutes. */
import { asc, desc, eq, sql } from "drizzle-orm";
import { db } from "../../db/index.js";
import { assessments, exams, instituteClasses, institutes, users } from "../../db/schema.js";
import { signInNameColumn } from "../auth/sign-in-name.js";
import { averageOf, figureColumns, type Results } from "./results.js";

/** Newest first. */
export const byAssessment = (results: Results) =>
  db
    .select({
      id: assessments.id,
      title: assessments.title,
      examTitle: exams.title,
      teacherName: users.name,
      instituteName: institutes.name,
      ...figureColumns(results),
    })
    .from(results)
    .innerJoin(assessments, eq(assessments.id, results.assessmentId))
    .innerJoin(users, eq(users.id, assessments.instructorId))
    .leftJoin(exams, eq(exams.id, assessments.examId))
    .leftJoin(institutes, eq(institutes.id, assessments.instituteId))
    .groupBy(assessments.id, exams.title, users.name, institutes.name)
    .orderBy(desc(assessments.createdAt), desc(assessments.id));

/** By the class a student was in when enrolled. Newest school year first. */
export const byClass = (results: Results) =>
  db
    .select({
      id: instituteClasses.id,
      name: instituteClasses.name,
      schoolYear: instituteClasses.schoolYear,
      instituteName: institutes.name,
      ...figureColumns(results),
    })
    .from(results)
    .innerJoin(instituteClasses, eq(instituteClasses.id, results.classId))
    .innerJoin(institutes, eq(institutes.id, instituteClasses.instituteId))
    .groupBy(instituteClasses.id, institutes.name)
    .orderBy(desc(instituteClasses.schoolYear), asc(instituteClasses.name), asc(institutes.name));

const studentRows = (results: Results) =>
  db
    .select({
      id: users.id,
      name: users.name,
      signInName: signInNameColumn,
      className: sql<string | null>`string_agg(distinct ${instituteClasses.name}, ', ')`,
      ...figureColumns(results),
    })
    .from(results)
    .innerJoin(users, eq(users.id, results.studentId))
    .leftJoin(instituteClasses, eq(instituteClasses.id, results.classId))
    .groupBy(users.id);

export const byStudent = (results: Results) => studentRows(results).orderBy(asc(users.name), asc(users.id));

/** Students whose average is below `weakPercent` of the settings, lowest first. */
export const needingHelp = (results: Results, weakPercent: number, limit = 10) =>
  studentRows(results)
    .having(sql`${averageOf(results)} < ${weakPercent}`)
    .orderBy(asc(averageOf(results)), asc(users.name))
    .limit(limit);
