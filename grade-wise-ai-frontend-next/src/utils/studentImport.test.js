import test from "node:test";
import assert from "node:assert/strict";
import {
  buildPasswordsCsv,
  buildSkippedCsv,
  checkStudents,
  detectColumns,
  getCheckableStudents,
  normalizeRows,
  readStudents,
  toListedStudent,
} from "./studentImport.js";
import { decodeCsv, readRowsFromFile, readRowsFromText } from "./readStudentList.js";

const read = async (text) => {
  const rows = normalizeRows(await readRowsFromText(text));
  return readStudents(rows, detectColumns(rows)).map(({ name, email }) => [name, email]);
};
const ALI = ["Ali Khan", "ali@example.test"];

test("reads lists however the spreadsheet separated them", async () => {
  assert.deepEqual(await read("Name,Email\nAli Khan,ali@example.test"), [ALI]);
  assert.deepEqual(await read("Name;Email\r\nAli Khan;ali@example.test\r\n;\r\n"), [ALI]);
  assert.deepEqual(await read("Name\tEmail\nAli Khan\tALI@example.test"), [ALI]);
  assert.deepEqual(await read('Email,Name\nali@example.test,"Khan, Ali ""AK"""'), [['Khan, Ali "AK"', "ali@example.test"]]);
});

test("recognises other headings and ignores other columns", async () => {
  assert.deepEqual(await read("Roll No,First Name,Last Name,E-mail Address,Class\n7,Ali,Khan,ali@example.test,9A"), [ALI]);
  assert.deepEqual(await read("Student Name,Class,Email ID\nAli Khan,9A,ali@example.test"), [ALI]);
  assert.deepEqual(await read("نام,ای میل\nمحمد علی,ali@example.test"), [["محمد علی", "ali@example.test"]]);
  assert.deepEqual(await read("الاسم الكامل,البريد الإلكتروني\nعلي,ali@example.test"), [["علي", "ali@example.test"]]);
});

test("reads roll numbers only for an institute", () => {
  const rows = normalizeRows([["Roll No", "Name", "Email"], ["9a-7", "Ali Khan", "ali@example.test"], ["", "Sara Ali", "sara@example.test"]]);
  const readRolls = (options) => readStudents(rows, detectColumns(rows, options)).map(({ rollNumber }) => rollNumber);
  assert.deepEqual(readRolls({ hasRollNumbers: true }), ["9A-7", ""]);
  assert.deepEqual(readRolls(), ["", ""]);
  const students = ["A1", "A1", "", "", "A 1"].map((rollNumber, key) => ({ key, name: "Ali Khan", email: `a${key}@example.test`, rollNumber }));
  const known = new Map(students.map(({ email }) => [email, "new"]));
  assert.deepEqual(checkStudents(students, known).map(({ status }) => status), ["new", "invalid", "new", "new", "invalid"]);
});

test("takes students without email in an institute, by roll number", () => {
  const rows = normalizeRows([["Roll No", "Name"], ["9a-7", "Ali Khan"], ["8", "Sara Ali"], ["", "No Number"]]);
  const forInstitute = { hasRollNumbers: true };
  const students = readStudents(rows, detectColumns(rows, forInstitute));
  assert.deepEqual(getCheckableStudents(students).map(toListedStudent), [
    { name: "Ali Khan", rollNumber: "9A-7" },
    { name: "Sara Ali", rollNumber: "8" },
  ]);
  const known = new Map([["9A-7|Ali Khan", "new"], ["8|Sara Ali", "unavailable"]]);
  const checked = checkStudents(students, known, forInstitute);
  assert.deepEqual(checked.map(({ status }) => status), ["new", "unavailable", "invalid"]);
  assert.match(checked[1].problem, /another name/);
  assert.match(checked[2].problem, /or a roll number/);
  // A corrected name is a new question for the server.
  assert.equal(checkStudents([{ ...students[1], name: "Omar" }], known, forInstitute)[0].status, "checking");
  assert.deepEqual(readStudents(rows, detectColumns(rows)), []);
});

test("reads a list without headings, or with unknown ones", async () => {
  assert.deepEqual(await read("1,Ali Khan,ali@example.test\n2,Sara Ali,sara@example.test"), [ALI, ["Sara Ali", "sara@example.test"]]);
  assert.deepEqual(await read("Nombre,Correo\nAli Khan,ali@example.test"), [ALI]);
});

test("asks for the columns when there are no addresses", () => {
  const rows = normalizeRows([["Name", "Class"], ["Ali Khan", 9]]);
  const layout = detectColumns(rows);
  assert.equal(layout.columns.email, null);
  assert.deepEqual(readStudents(rows, layout), []);
});

test("tidies cells of any type and drops empty rows", () => {
  assert.deepEqual(normalizeRows([["\uFEFFName", "Email", null], [null, "", " "], ["  Ali\n Khan ", "\u200Eali@example.test"], [12]]), [
    ["Name", "Email", ""],
    ["Ali Khan", "ali@example.test", ""],
    ["12", "", ""],
  ]);
});

test("says what is wrong with a row", () => {
  const students = [
    { key: 0, name: "Ali Khan", email: "ali@example.test" },
    { key: 1, name: "Ali Khan", email: "ali@example.test" },
    { key: 2, name: "", email: "b@example.test" },
    { key: 3, name: "Sara Ali", email: "sara@" },
    { key: 4, name: "???? ???", email: "c@example.test" },
    { key: 5, name: "Teacher", email: "t@example.test" },
    { key: 6, name: "Old Student", email: "old@example.test" },
    { key: 7, name: "Not Asked", email: "later@example.test" },
  ];
  const known = new Map([["ali@example.test", "new"], ["t@example.test", "unavailable"], ["old@example.test", "existing"]]);
  assert.deepEqual(
    checkStudents(students, known).map(({ status }) => status),
    ["new", "invalid", "invalid", "invalid", "invalid", "unavailable", "existing", "checking"]
  );
  assert.deepEqual(getCheckableStudents(students).map(({ email }) => email), ["ali@example.test", "t@example.test", "old@example.test", "later@example.test"]);
});

test("keeps Urdu letters and refuses files that lost them", () => {
  assert.equal(decodeCsv(new TextEncoder().encode("محمد علی")), "محمد علی");
  assert.equal(decodeCsv(new Uint8Array([0xff, 0xfe, 0x45, 0x06])), "م");
  assert.throws(() => decodeCsv(new Uint8Array([0xe3, 0xcd, 0xe3])), /Upload the Excel file/);
});

test("refuses files it cannot read, before reading them", async () => {
  await assert.rejects(readRowsFromFile({ name: "a.csv", size: 3e6 }), /larger than 2 MB/);
  await assert.rejects(readRowsFromFile({ name: "a.xls", size: 1 }), /old Excel format/);
  await assert.rejects(readRowsFromFile({ name: "a.pdf", size: 1 }), /Choose an Excel/);
});

test("never writes a name that a spreadsheet would run as a formula", () => {
  const csv = buildSkippedCsv([{ name: "=HYPERLINK(1)", email: "a@example.test", problem: "Too short, sorry" }]);
  assert.equal(csv, "Name,Email,Reason\n'=HYPERLINK(1),a@example.test,\"Too short, sorry\"");
  assert.match(buildPasswordsCsv([{ name: "Ali", signInName: "a@b.test", password: "Kf7m-Qp3x-9Tnd" }], "https://x.test/login"), /Ali,a@b\.test,Kf7m-Qp3x-9Tnd,https/);
});
