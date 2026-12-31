export const INSTITUTE_ROLE_LABELS = { owner: "Owner", admin: "Admin", teacher: "Teacher", student: "Student" };

/** The roles someone may give to staff. Only an owner chooses owners and admins. */
export const getStaffRoleOptions = (isOwner) =>
  (isOwner ? ["teacher", "admin", "owner"] : ["teacher"]).map((value) => ({ value, label: INSTITUTE_ROLE_LABELS[value] }));

/**
 * Who can take over the assessments of someone who leaves. Admins who may only view assessments
 * cannot give them to an admin, themselves included.
 */
export const getSuccessors = (staff, leavingId, { isOwner, settings }) =>
  staff.filter(({ id, role }) => id !== leavingId && (isOwner || role !== "admin" || settings.adminAssessmentAccess === "edit"));

/** "2026-27" becomes "2027-28", and "2026" becomes "2027". */
export function getNextSchoolYear(schoolYear) {
  const [first, second] = schoolYear.split("-").map(Number);
  const next = String(first + 1);
  return second === undefined ? next : `${next}-${String((second + 1) % 100).padStart(2, "0")}`;
}

/** "9-A, 2026-27". */
export const getClassLabel = ({ name, schoolYear }) => `${name}, ${schoolYear}`;

/** Where the menu's Institutes link leads: with a single institute, straight to it. */
export const getInstitutesPath = (institutes) =>
  institutes.length === 1 ? `/instructor/institutes/${institutes[0].id}` : "/instructor/institutes";

/**
 * What is wrong with an institute's AI key, or null. Only owners and admins are told the state
 * of the key, so for everyone else there is nothing to say.
 */
export function getKeyWarning({ aiKey }) {
  if (!aiKey) return null;
  if (!aiKey.hasGeminiApiKey) {
    return { tone: "warning", text: "This institute has no AI key yet. Until its owner adds one, no exam can be written or started." };
  }
  if (aiKey.problem === "rejected") {
    return { tone: "danger", text: "Google refuses this institute's AI key. No exam can start until its owner replaces the key." };
  }
  if (aiKey.problem === "limit") {
    return {
      tone: "warning",
      text: "This institute's AI key reached its limit at Google. Exams may fail to start until the limit resets or is raised.",
    };
  }
  return null;
}
