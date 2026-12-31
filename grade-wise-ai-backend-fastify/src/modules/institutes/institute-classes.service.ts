import { and, asc, desc, eq, exists, inArray, sql } from "drizzle-orm";
import { db } from "../../db/index.js";
import { classMembers, enrollments, instituteClasses, instituteMembers, users } from "../../db/schema.js";
import { ConflictError, NotFoundError } from "../../utils/errors.js";
import type { Transaction } from "../auth/user-accounts.js";
import {
  requireInstituteManager,
  requireInstituteStaff,
  seesOwnClassesOnly,
  subqueryColumn,
  type Requester,
} from "./institute-access.js";
import { lockInstitute } from "./institute-members.js";
import { addToClassWithin } from "./institute-students.service.js";
import type { ClassInput } from "./institutes.schema.js";

const NAME_TAKEN = "This institute already has a class with that name and year.";

const isClassOf = (instituteId: number, classId: number) =>
  and(eq(instituteClasses.id, classId), eq(instituteClasses.instituteId, instituteId));

/** The classes this person may see, newest year first. */
export async function listClassesService(instituteId: number, requester: Requester) {
  const access = await requireInstituteStaff(instituteId, requester);
  const isOwnClass = exists(
    db
      .select({ id: classMembers.id })
      .from(classMembers)
      .where(and(eq(classMembers.classId, instituteClasses.id), eq(classMembers.userId, requester.id)))
  );
  const activeMembers = sql`from ${classMembers}
    inner join ${instituteMembers} on ${instituteMembers.userId} = ${classMembers.userId}
      and ${instituteMembers.instituteId} = ${instituteId} and ${instituteMembers.leftAt} is null
    inner join ${users} on ${users.id} = ${classMembers.userId}
    where ${classMembers.classId} = ${instituteClasses.id}`;
  return db
    .select({
      id: instituteClasses.id,
      name: instituteClasses.name,
      schoolYear: instituteClasses.schoolYear,
      studentCount: subqueryColumn<number>(
        sql`(select count(*)::int ${activeMembers} and ${instituteMembers.role} = 'student')`
      ),
      teachers: subqueryColumn<{ id: number; name: string }[]>(sql`(
        select coalesce(json_agg(json_build_object('id', ${users.id}, 'name', ${users.name}) order by ${users.name}), '[]'::json)
        ${activeMembers} and ${instituteMembers.role} <> 'student')`),
      isOwnClass: subqueryColumn<boolean>(isOwnClass),
    })
    .from(instituteClasses)
    .where(and(eq(instituteClasses.instituteId, instituteId), seesOwnClassesOnly(access) ? isOwnClass : undefined))
    .orderBy(desc(instituteClasses.schoolYear), asc(instituteClasses.name));
}

async function insertClass(trx: Transaction, instituteId: number, input: ClassInput): Promise<number> {
  const [created] = await trx
    .insert(instituteClasses)
    .values({ ...input, instituteId })
    .onConflictDoNothing()
    .returning({ id: instituteClasses.id });
  if (!created) throw new ConflictError(NAME_TAKEN);
  return created.id;
}

export async function createClassService(instituteId: number, input: ClassInput, requester: Requester) {
  await requireInstituteManager(instituteId, requester);
  return { id: await db.transaction((trx) => insertClass(trx, instituteId, input)) };
}

export async function updateClassService(
  instituteId: number,
  classId: number,
  input: ClassInput,
  requester: Requester
): Promise<void> {
  await requireInstituteManager(instituteId, requester);
  await db.transaction(async (trx) => {
    await lockInstitute(trx, instituteId);
    const [twin] = await trx
      .select({ id: instituteClasses.id })
      .from(instituteClasses)
      .where(
        and(
          eq(instituteClasses.instituteId, instituteId),
          eq(instituteClasses.name, input.name),
          eq(instituteClasses.schoolYear, input.schoolYear)
        )
      )
      .limit(1);
    if (twin && twin.id !== classId) throw new ConflictError(NAME_TAKEN);
    const updated = await trx
      .update(instituteClasses)
      .set(input)
      .where(isClassOf(instituteId, classId))
      .returning({ id: instituteClasses.id });
    if (updated.length === 0) throw new NotFoundError("Class");
  });
}

/** Only for a class that no exam used: results are shown by class. */
export async function deleteClassService(
  instituteId: number,
  classId: number,
  requester: Requester
): Promise<void> {
  await requireInstituteManager(instituteId, requester);
  await db.transaction(async (trx) => {
    const [found] = await trx
      .select({ id: instituteClasses.id })
      .from(instituteClasses)
      .where(isClassOf(instituteId, classId))
      .for("update");
    if (!found) throw new NotFoundError("Class");
    const [used] = await trx
      .select({ id: enrollments.id })
      .from(enrollments)
      .where(eq(enrollments.classId, classId))
      .limit(1);
    if (used) throw new ConflictError("Students of this class are enrolled in exams, so it cannot be deleted.");
    await trx.delete(instituteClasses).where(eq(instituteClasses.id, classId));
  });
}

export async function addClassMembersService(
  instituteId: number,
  classId: number,
  userIds: number[],
  requester: Requester
) {
  await requireInstituteManager(instituteId, requester);
  return { added: await db.transaction((trx) => addToClassWithin(trx, instituteId, classId, [...new Set(userIds)])) };
}

export async function removeClassMembersService(
  instituteId: number,
  classId: number,
  userIds: number[],
  requester: Requester
) {
  await requireInstituteManager(instituteId, requester);
  const [found] = await db
    .select({ id: instituteClasses.id })
    .from(instituteClasses)
    .where(isClassOf(instituteId, classId))
    .limit(1);
  if (!found) throw new NotFoundError("Class");
  const removed = await db
    .delete(classMembers)
    .where(and(eq(classMembers.classId, classId), inArray(classMembers.userId, userIds)))
    .returning({ id: classMembers.id });
  return { removed: removed.length };
}

/** A class for the next school year with the same people. The old one stays as it is. */
export async function copyClassService(
  instituteId: number,
  classId: number,
  input: ClassInput,
  requester: Requester
) {
  await requireInstituteManager(instituteId, requester);
  return db.transaction(async (trx) => {
    const [source] = await trx
      .select({ id: instituteClasses.id })
      .from(instituteClasses)
      .where(isClassOf(instituteId, classId))
      .limit(1);
    if (!source) throw new NotFoundError("Class");
    const people = await trx
      .select({ userId: classMembers.userId })
      .from(classMembers)
      .where(eq(classMembers.classId, classId));
    const id = await insertClass(trx, instituteId, input);
    const copied =
      people.length > 0 ? await addToClassWithin(trx, instituteId, id, people.map(({ userId }) => userId)) : 0;
    return { id, copied };
  });
}
