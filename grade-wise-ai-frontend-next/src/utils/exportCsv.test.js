import test from "node:test";
import assert from "node:assert/strict";
import { escapeCsvField, buildUsersCsv } from "./exportCsv.js";

test("escapeCsvField escapes quotes, commas, and newlines", () => {
  assert.strictEqual(escapeCsvField("plain"), "plain");
  assert.strictEqual(escapeCsvField('Ada "Lovelace"'), '"Ada ""Lovelace"""');
  assert.strictEqual(escapeCsvField("Doe, Jane"), '"Doe, Jane"');
  assert.strictEqual(escapeCsvField("line1\nline2"), '"line1\nline2"');
  assert.strictEqual(escapeCsvField(null), "");
});

test("escapeCsvField stops spreadsheets from running user text as a formula", () => {
  for (const text of ["=1+1", "+92300", "-5", "@SUM(A1)", "\t=1"]) {
    assert.strictEqual(escapeCsvField(text), `'${text}`);
  }
  assert.strictEqual(escapeCsvField('=HYPERLINK("x")'), `"'=HYPERLINK(""x"")"`);
  assert.strictEqual(escapeCsvField("ada@example.com"), "ada@example.com");
});

test("buildUsersCsv generates header and properly formatted user rows", () => {
  const csv = buildUsersCsv([
    {
      id: 1,
      name: 'Dr. "Ada", PhD',
      email: "ada@example.com",
      role: "instructor",
      verified: true,
      createdAt: "2026-01-15T10:00:00Z",
    },
    {
      id: 2,
      name: "Bob",
      email: "bob@example.com",
      role: "student",
      verified: false,
      created_at: "2026-02-01",
    },
  ]);

  const lines = csv.split("\n");
  assert.strictEqual(lines[0], "ID,Name,Email or sign-in name,Role,Verified,Stopped,Created At");
  assert.strictEqual(
    lines[1],
    '1,"Dr. ""Ada"", PhD",ada@example.com,instructor,Yes,No,2026-01-15T10:00:00Z'
  );
  assert.strictEqual(lines[2], "2,Bob,bob@example.com,student,No,No,2026-02-01");
});

test("buildUsersCsv returns header only for empty array", () => {
  assert.strictEqual(buildUsersCsv([]), "ID,Name,Email or sign-in name,Role,Verified,Stopped,Created At");
});
