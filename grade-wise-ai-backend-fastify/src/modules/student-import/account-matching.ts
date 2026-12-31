import { and, eq, inArray } from "drizzle-orm";
import { instituteMembers, users, type InstituteRole } from "../../db/schema.js";
import type { Reader } from "../institutes/institute-access.js";
import { findStaffAmong } from "../institutes/institute-students.service.js";
import type { ListedStudent } from "./student-import.schema.js";

/** `unavailable`: a staff account, or a roll number that belongs to someone with another name. */
export type StudentStatus = "new" | "existing" | "unavailable";
export interface AccountMatch {
  status: StudentStatus;
  userId: number | null;
}

const NEW: AccountMatch = { status: "new", userId: null };

/**
 * Which of these accounts can be a student here. In an institute that is everyone but its own
 * staff, because a teacher elsewhere may study there. Privately it is only student accounts.
 */
async function matchByEmail(from: Reader, emails: string[], instituteId: number | undefined) {
  if (emails.length === 0) return new Map<string | null, AccountMatch>();
  const accounts = await from
    .select({ id: users.id, email: users.email, role: users.role })
    .from(users)
    .where(inArray(users.email, emails));
  const staff = instituteId ? await findStaffAmong(from, instituteId, accounts.map(({ id }) => id)) : null;
  return new Map(
    accounts.map(({ id, email, role }): [string | null, AccountMatch] => {
      const isUsable = staff ? !staff.has(id) : role === "student";
      return [email, { status: isUsable ? "existing" : "unavailable", userId: id }];
    })
  );
}

export interface RollNumberHolder {
  userId: number;
  name: string;
  role: InstituteRole;
  leftAt: Date | null;
}

const toComparable = (name: string) => name.normalize("NFC").replace(/\s+/g, " ").trim().toLowerCase();

/**
 * Who a student without email is. Roll numbers are given out again, so the number alone is not
 * enough: the name must match too, or a new student would get the account of an earlier one.
 */
export function matchByRollNumber(name: string, holder: RollNumberHolder | undefined): AccountMatch {
  if (!holder) return NEW;
  if (holder.role === "student" && toComparable(holder.name) === toComparable(name)) {
    return { status: "existing", userId: holder.userId };
  }
  return holder.leftAt ? NEW : { status: "unavailable", userId: null };
}

/** The account of each student on a list, found by email address or else by roll number. */
export async function matchAccounts(
  from: Reader,
  students: ListedStudent[],
  instituteId: number | undefined
): Promise<AccountMatch[]> {
  const byEmail = await matchByEmail(from, students.flatMap(({ email }) => email ?? []), instituteId);
  const rollNumbers = students.flatMap(({ email, rollNumber }) => (email ? [] : (rollNumber ?? [])));
  const holders =
    instituteId && rollNumbers.length > 0
      ? await from
          .select({
            rollNumber: instituteMembers.rollNumber,
            userId: users.id,
            name: users.name,
            role: instituteMembers.role,
            leftAt: instituteMembers.leftAt,
          })
          .from(instituteMembers)
          .innerJoin(users, eq(users.id, instituteMembers.userId))
          .where(and(eq(instituteMembers.instituteId, instituteId), inArray(instituteMembers.rollNumber, rollNumbers)))
      : [];
  const byRollNumber = new Map(holders.map((holder) => [holder.rollNumber, holder]));
  return students.map(({ name, email, rollNumber }) =>
    email ? (byEmail.get(email) ?? NEW) : matchByRollNumber(name, byRollNumber.get(rollNumber ?? null))
  );
}
