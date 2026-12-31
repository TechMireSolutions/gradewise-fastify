import { requiredEmailField } from "../schemas/fields.js";
import { isRollNumber } from "../schemas/instituteSchemas.js";
import { toCsv } from "./exportCsv.js";

/** The most students the backend takes in one request. */
export const MAX_IMPORT_STUDENTS = 500;
const MAX_NAME_LENGTH = 100;
const MAX_EMAIL_LENGTH = 254;

/** Heading words by column, in English, Urdu, Arabic and Persian, without spaces or punctuation. */
const HEADINGS = {
  email: ["email", "emailaddress", "mail", "studentemail", "emailid", "ایمیل", "ایمیلایڈریس", "البريدالإلكتروني", "البريدالالكتروني"],
  name: ["name", "fullname", "studentname", "student", "studentfullname", "نام", "مکملنام", "الاسم", "اسم", "الاسمالكامل", "نامونامخانوادگی"],
  firstName: ["firstname", "forename", "givenname", "پہلانام", "الاسمالأول", "الاسمالاول"],
  lastName: ["lastname", "surname", "familyname", "آخرینام", "اسمالعائلة", "نامخانوادگی"],
  rollNumber: ["rollnumber", "rollno", "roll", "studentid", "admissionno", "admissionnumber", "registrationno", "رولنمبر", "رقمالطالب", "شمارهدانشجویی"],
};

const toHeading = (cell) => cell.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
const isBlank = (row) => row.every((cell) => !cell);

/** Every cell as tidy text, without empty rows, and with all rows equally long. */
export function normalizeRows(rows) {
  const texts = rows
    .map((row) => row.map((cell) => String(cell ?? "").replace(/[\uFEFF\u200E\u200F\u202A-\u202E]/g, "").replace(/\s+/g, " ").trim()))
    .filter((row) => !isBlank(row));
  const width = Math.max(0, ...texts.map((row) => row.length));
  return texts.map((row) => [...row, ...Array(width - row.length).fill("")]);
}

/**
 * Finds the columns by their headings or, without headings, by which one holds addresses.
 * `name` may be a first name when `lastName` is set. A column that was not found is null.
 * `hasRollNumbers` looks for roll numbers too, which only an institute keeps.
 */
export function detectColumns(rows, { hasRollNumbers = false } = {}) {
  const [first = []] = rows;
  const headings = first.map(toHeading);
  const find = (key) => {
    const index = headings.findIndex((heading) => HEADINGS[key].includes(heading));
    return index === -1 ? null : index;
  };
  const fullName = find("name");
  const found = { email: find("email"), name: fullName ?? find("firstName"), lastName: fullName === null ? find("lastName") : null };
  const rollNumber = hasRollNumbers ? find("rollNumber") : null;
  if (Object.values(found).some((index) => index !== null)) return { hasHeader: true, columns: { ...found, rollNumber } };

  const addresses = first.map((_, column) => rows.filter((row) => row[column].includes("@")).length);
  const most = Math.max(0, ...addresses);
  const email = most > 0 ? addresses.indexOf(most) : null;
  const name = first.findIndex((cell, column) => column !== email && /\p{L}/u.test(cell));
  // A first row without an address, above rows with one, is a heading in words we do not know.
  const hasHeader = email !== null && rows.length > 1 && !first[email].includes("@");
  return { hasHeader, columns: { email, name: name === -1 ? null : name, lastName: null, rollNumber } };
}

/** A name, and something to sign in with: an email address or, in an institute, a roll number. */
export const needsColumns = ({ name, email, rollNumber }) => name === null || (email === null && rollNumber === null);

/** The students in `rows`, each with a `key` that stays the same while it is edited. */
export function readStudents(rows, { hasHeader, columns }) {
  if (needsColumns(columns)) return [];
  return rows
    .slice(hasHeader ? 1 : 0)
    .map((row, index) => ({
      key: index,
      name: [row[columns.name], columns.lastName === null ? "" : row[columns.lastName]].filter(Boolean).join(" "),
      email: columns.email === null ? "" : row[columns.email].toLowerCase(),
      rollNumber: columns.rollNumber === null ? "" : row[columns.rollNumber].toUpperCase(),
    }))
    .filter(({ name, email }) => name || email);
}

/** Characters that a spreadsheet lost while saving: "????" in place of an Urdu or Arabic name. */
const LOST_CHARACTERS = /\uFFFD|\?{2,}/;

function findProblem({ name, email, rollNumber }, hasRollNumbers) {
  if (!name) return "The name is missing.";
  if (LOST_CHARACTERS.test(name)) return "The name lost its letters when the file was saved. Upload the Excel file instead.";
  if (name.length < 2) return "The name is too short.";
  if (name.length > MAX_NAME_LENGTH) return `The name is longer than ${MAX_NAME_LENGTH} characters.`;
  if (!email && !rollNumber) {
    return hasRollNumbers ? "Add an email address or a roll number." : "The email address is missing.";
  }
  if (email && (email.length > MAX_EMAIL_LENGTH || !requiredEmailField.safeParse(email).success)) return "The email address is not valid.";
  if (rollNumber && !isRollNumber(rollNumber)) return "The roll number may have up to 20 letters, digits, hyphens and slashes.";
  return null;
}

/** Whom the server's answer is about. Without email, both the roll number and the name count. */
export const getCheckKey = ({ name, email, rollNumber }) => email || `${rollNumber}|${name}`;

/** Students worth asking the server about, each once. */
export const getCheckableStudents = (students) => [
  ...new Map(
    students.filter((student) => !findProblem(student)).map((student) => [getCheckKey(student), student])
  ).values(),
];

/** One student as the import endpoints take it. */
export const toListedStudent = ({ name, email, rollNumber }) => ({
  name,
  ...(email && { email }),
  ...(rollNumber && { rollNumber }),
});

/**
 * Adds a `status` to every student: "new", "existing", "unavailable", "invalid", or "checking"
 * while `knownStatuses`, a Map from `getCheckKey` to the server's answer, does not have it yet.
 */
export function checkStudents(students, knownStatuses, { hasRollNumbers = false } = {}) {
  const seen = new Set();
  const seenRollNumbers = new Set();
  return students.map((student) => {
    const problem = findProblem(student, hasRollNumbers);
    if (problem) return { ...student, status: "invalid", problem };
    if (student.email && seen.has(student.email)) {
      return { ...student, status: "invalid", problem: "This email address is already on the list above." };
    }
    if (student.rollNumber && seenRollNumbers.has(student.rollNumber)) {
      return { ...student, status: "invalid", problem: "This roll number is already on the list above." };
    }
    seen.add(student.email);
    if (student.rollNumber) seenRollNumbers.add(student.rollNumber);
    const status = knownStatuses.get(getCheckKey(student)) ?? "checking";
    if (status !== "unavailable") return { ...student, status };
    const reason = student.email
      ? "This address belongs to an account that cannot be a student here."
      : "This roll number belongs to someone with another name.";
    return { ...student, status, problem: reason };
  });
}

export const isImportable = ({ status }) => status === "new" || status === "existing";
export const hasProblem = ({ status }) => status === "invalid" || status === "unavailable";

export const buildTemplateCsv = ({ hasRollNumbers = false } = {}) =>
  toCsv([["Name", "Email", ...(hasRollNumbers ? ["Roll number"] : [])]]);

export function buildSkippedCsv(students) {
  const hasRollNumbers = students.some(({ rollNumber }) => rollNumber);
  return toCsv([
    ["Name", "Email", ...(hasRollNumbers ? ["Roll number"] : []), "Reason"],
    ...students.map(({ name, email, rollNumber, problem }) => [name, email, ...(hasRollNumbers ? [rollNumber] : []), problem]),
  ]);
}

export const buildPasswordsCsv = (credentials, signInUrl) =>
  toCsv([
    ["Name", "Email or sign-in name", "Temporary password", "Sign in at"],
    ...credentials.map(({ name, signInName, password }) => [name, signInName, password, signInUrl]),
  ]);

/** "1 student", "2 students". */
export const countStudents = (count) => `${count.toLocaleString("en-US")} ${count === 1 ? "student" : "students"}`;
