import { and, asc, count, eq, ne, sql } from "drizzle-orm";
import { db } from "../../db/index.js";
import { assessments, instituteInvitations, instituteMembers, institutes, users } from "../../db/schema.js";
import { queueStaffInvitation } from "../../queue/invitations.js";
import { AppError, ConflictError, ForbiddenError, NotFoundError } from "../../utils/errors.js";
import { logActivity } from "../admin/activity-log.js";
import {
  isActiveMember,
  isManager,
  isOwner,
  mayCreateAssessments,
  requireInstituteManager,
  requireInstituteStaff,
  subqueryColumn,
  type InstituteAccess,
  type Requester,
} from "./institute-access.js";
import { getInstituteKeyStatus } from "./institute-ai-key.service.js";
import type { CreateInstituteInput, UpdateInstituteInput } from "./institutes.schema.js";

/** What the screens need to know about an institute and the requester's place in it. */
async function describeInstitute(access: InstituteAccess) {
  const { institute, role } = access;
  const canManage = isManager(access);
  return {
    id: institute.id,
    name: institute.name,
    code: institute.code,
    role,
    canManage,
    isOwner: isOwner(access),
    endsAtClose: institute.endsAtClose,
    canCreateAssessments: role !== null && mayCreateAssessments(access),
    aiKey: canManage ? await getInstituteKeyStatus(institute.id) : null,
  };
}

/** The institutes where this person works. */
export async function listMyInstitutesService(requester: Requester) {
  const rows = await db
    .select({ institute: institutes, role: instituteMembers.role })
    .from(instituteMembers)
    .innerJoin(institutes, eq(institutes.id, instituteMembers.instituteId))
    .where(and(eq(instituteMembers.userId, requester.id), ne(instituteMembers.role, "student"), isActiveMember))
    .orderBy(asc(institutes.name));
  // A site admin who works in an institute is listed with what the institute lets them do.
  return Promise.all(rows.map((row) => describeInstitute({ ...row, isSiteAdmin: false })));
}

/** Every institute, for site admins. */
export async function listAllInstitutesService() {
  const activeWith = (role: "owner" | "teacher" | "student") =>
    subqueryColumn<number>(sql`(select count(*)::int from ${instituteMembers}
      where ${instituteMembers.instituteId} = ${institutes.id}
        and ${instituteMembers.role} = ${role} and ${instituteMembers.leftAt} is null)`);
  return db
    .select({
      id: institutes.id,
      name: institutes.name,
      code: institutes.code,
      createdAt: institutes.createdAt,
      teachers: activeWith("teacher"),
      students: activeWith("student"),
      owners: subqueryColumn<string[]>(sql`(select coalesce(json_agg(${users.name} order by ${users.name}), '[]'::json)
        from ${instituteMembers} inner join ${users} on ${users.id} = ${instituteMembers.userId}
        where ${instituteMembers.instituteId} = ${institutes.id}
          and ${instituteMembers.role} = 'owner' and ${instituteMembers.leftAt} is null)`),
      assessments: subqueryColumn<number>(
        sql`(select count(*)::int from ${assessments} where ${assessments.instituteId} = ${institutes.id})`
      ),
    })
    .from(institutes)
    .orderBy(asc(institutes.name));
}

/** Creates an institute and invites its owner. Nobody but the owner sees the link. */
export async function createInstituteService(input: CreateInstituteInput, requester: Requester) {
  const { institute, invitationId } = await db.transaction(async (trx) => {
    const [created] = await trx
      .insert(institutes)
      .values({ name: input.name, code: input.code, createdBy: requester.id })
      .onConflictDoNothing({ target: institutes.code })
      .returning();
    if (!created) throw new ConflictError(`Another institute already uses the code ${input.code}.`);
    const [invitation] = await trx
      .insert(instituteInvitations)
      .values({ instituteId: created.id, email: input.ownerEmail, name: input.ownerName, role: "owner" })
      .returning({ id: instituteInvitations.id });
    if (!invitation) throw new AppError("CREATE_FAILED", "Failed to invite the owner", 500);
    await logActivity(trx, requester.id, {
      action: "institute_created",
      details: { institute: created.name, code: created.code },
    });
    return { institute: created, invitationId: invitation.id };
  });
  const { later } = await queueStaffInvitation(invitationId);
  return { id: institute.id, name: institute.name, code: institute.code, isInvitationLater: later > 0 };
}

export async function getInstituteService(instituteId: number, requester: Requester) {
  const access = await requireInstituteStaff(instituteId, requester);
  const {
    teacherStudentAccess,
    teachersCanCreate,
    teachersCanChangeMarking,
    teachersCanChangeMarks,
    adminAssessmentAccess,
    allowsPrivateUse,
    endsAtClose,
  } = access.institute;
  return {
    ...(await describeInstitute(access)),
    settings: {
      teacherStudentAccess,
      teachersCanCreate,
      teachersCanChangeMarking,
      teachersCanChangeMarks,
      adminAssessmentAccess,
      allowsPrivateUse,
      endsAtClose,
    },
  };
}

export async function updateInstituteService(
  instituteId: number,
  input: UpdateInstituteInput,
  requester: Requester
) {
  const access = await requireInstituteManager(instituteId, requester);
  const next = input.adminAssessmentAccess;
  // Otherwise admins could lift their own limit.
  if (next !== undefined && next !== access.institute.adminAssessmentAccess && !isOwner(access)) {
    throw new ForbiddenError("Only the institute's owner can change what admins may do.");
  }
  await db
    .update(institutes)
    .set({ ...input, updatedAt: new Date() })
    .where(eq(institutes.id, instituteId));
  return getInstituteService(instituteId, requester);
}

/** Only for an institute created by mistake: one that is in use keeps its students and results. */
export async function deleteInstituteService(instituteId: number, requester: Requester): Promise<void> {
  await db.transaction(async (trx) => {
    const [institute] = await trx
      .select({ name: institutes.name, code: institutes.code })
      .from(institutes)
      .where(eq(institutes.id, instituteId))
      .for("update");
    if (!institute) throw new NotFoundError("Institute");

    const [work] = await trx
      .select({ total: count() })
      .from(assessments)
      .where(eq(assessments.instituteId, instituteId));
    const [students] = await trx
      .select({ total: count() })
      .from(instituteMembers)
      .where(and(eq(instituteMembers.instituteId, instituteId), eq(instituteMembers.role, "student")));
    if ((work?.total ?? 0) > 0 || (students?.total ?? 0) > 0) {
      throw new ConflictError("This institute has students or assessments, so it cannot be deleted.");
    }
    await trx.delete(institutes).where(eq(institutes.id, instituteId));
    await logActivity(trx, requester.id, {
      action: "institute_deleted",
      details: { institute: institute.name, code: institute.code },
    });
  });
}
