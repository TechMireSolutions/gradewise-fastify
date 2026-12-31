import { and, asc, desc, eq, exists, gte, ilike, isNotNull, isNull, lt, ne, not, or, sql, type SQL } from "drizzle-orm";
import { db } from "../../db/index.js";
import { enrollments, users } from "../../db/schema.js";
import { AppError } from "../../utils/errors.js";
import { containsPattern } from "../../utils/search-pattern.js";
import { signInNameColumn } from "../auth/sign-in-name.js";
import { isInClass, type Requester } from "../institutes/institute-access.js";
import { loadAssessmentForManagement } from "./assessments-common.js";
import { enrollableStudents } from "./enrollable-students.js";
import {
  MAX_BULK_ENROLLMENTS,
  type CandidateFilters,
  type CandidatesQuery,
} from "./assessments.schema.js";

const enrolledIn = (assessmentId: number): SQL =>
  exists(
    db
      .select({ id: enrollments.id })
      .from(enrollments)
      .where(and(eq(enrollments.studentId, users.id), eq(enrollments.assessmentId, assessmentId)))
  );

const joinedBy = (source: NonNullable<CandidateFilters["source"]>, requesterId: number) =>
  ({
    mine: eq(users.createdBy, requesterId),
    self: isNull(users.createdBy),
    other: and(isNotNull(users.createdBy), ne(users.createdBy, requesterId)),
  })[source];

const ORDER: Record<CandidatesQuery["sort"], SQL[]> = {
  newest: [desc(users.createdAt), desc(users.id)],
  oldest: [asc(users.createdAt), asc(users.id)],
  // The id settles equal names, so no student is repeated or skipped between pages.
  name_asc: [asc(sql`lower(${users.name})`), asc(users.id)],
  name_desc: [desc(sql`lower(${users.name})`), desc(users.id)],
};

/** Checks access to both assessments, then builds the conditions of the filters. */
async function matchingStudents(assessmentId: number, filters: CandidateFilters, requester: Requester) {
  const assessment = await loadAssessmentForManagement(assessmentId, requester.id, requester.role);
  // Filtering by an assessment shows who is in it, so it must be the requester's too.
  if (filters.fromAssessmentId) {
    await loadAssessmentForManagement(filters.fromAssessmentId, requester.id, requester.role);
  }

  const search = filters.search ? containsPattern(filters.search) : undefined;
  return and(
    await enrollableStudents(assessment, requester),
    search ? or(ilike(users.name, search), ilike(signInNameColumn, search)) : undefined,
    filters.source ? joinedBy(filters.source, requester.id) : undefined,
    filters.registeredFrom ? gte(users.createdAt, filters.registeredFrom) : undefined,
    filters.registeredBefore ? lt(users.createdAt, filters.registeredBefore) : undefined,
    filters.fromAssessmentId ? enrolledIn(filters.fromAssessmentId) : undefined,
    filters.classId && assessment.instituteId ? isInClass(filters.classId, assessment.instituteId) : undefined
  );
}

/** One page of the students this person may enroll. Never says who registered a student. */
export async function getCandidatesService(assessmentId: number, query: CandidatesQuery, requester: Requester) {
  const matching = await matchingStudents(assessmentId, query, requester);
  const isEnrolled = enrolledIn(assessmentId);
  const byStatus = { all: undefined, enrolled: isEnrolled, not_enrolled: not(isEnrolled) }[query.status];
  const where = and(matching, byStatus);

  const [students, [counts]] = await Promise.all([
    db
      .select({
        id: users.id,
        name: users.name,
        email: users.email,
        signInName: signInNameColumn,
        createdAt: users.createdAt,
        source: sql<"mine" | "self" | "other">`case
          when ${users.createdBy} is null then 'self'
          when ${users.createdBy} = ${requester.id} then 'mine'
          else 'other' end`,
        isEnrolled: sql<boolean>`${isEnrolled}`,
      })
      .from(users)
      .where(where)
      .orderBy(...ORDER[query.sort])
      .limit(query.limit)
      .offset((query.page - 1) * query.limit),
    db
      .select({
        total: sql<number>`count(*)`,
        selectable: sql<number>`count(case when ${not(isEnrolled)} then 1 end)`,
      })
      .from(users)
      .where(where),
  ]);

  return {
    students,
    total: Number(counts?.total ?? 0),
    /** Of all matches, those not enrolled yet. */
    selectable: Number(counts?.selectable ?? 0),
    page: query.page,
    limit: query.limit,
  };
}

/** Every student that matches the filters and is not enrolled yet, for "Select all". */
export async function getSelectableCandidatesService(
  assessmentId: number,
  filters: CandidateFilters,
  requester: Requester
) {
  const matching = await matchingStudents(assessmentId, filters, requester);
  const students = await db
    .select({ id: users.id, name: users.name, email: users.email, signInName: signInNameColumn })
    .from(users)
    .where(and(matching, not(enrolledIn(assessmentId))))
    .orderBy(...ORDER.name_asc)
    .limit(MAX_BULK_ENROLLMENTS + 1);
  if (students.length > MAX_BULK_ENROLLMENTS) {
    throw new AppError(
      "TOO_MANY_MATCHES",
      `More than ${MAX_BULK_ENROLLMENTS} students match. Use the filters to narrow the list.`,
      400
    );
  }
  return students;
}
