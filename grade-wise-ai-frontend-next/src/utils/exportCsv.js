import { downloadUrl } from "./downloadUrl.js";
import { getSignInName } from "./signInName.js";

/**
 * Quotes a value for CSV. Spreadsheets run a cell that starts with =, +, -, @,
 * a tab or a line break as a formula, so those get a leading apostrophe.
 */
export function escapeCsvField(value) {
  const raw = String(value ?? "");
  const str = /^[=+\-@\t\r\n]/.test(raw) ? `'${raw}` : raw;
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/** CSV text from rows of plain values. */
export const toCsv = (rows) => rows.map((row) => row.map(escapeCsvField).join(",")).join("\n");

/** Starts the file with a mark that tells Excel to read Urdu and Arabic letters correctly. */
export function downloadCsv(content, fileName) {
  const url = URL.createObjectURL(new Blob(["\uFEFF", content], { type: "text/csv;charset=utf-8;" }));
  downloadUrl(url, fileName);
  URL.revokeObjectURL(url);
}

export function buildUsersCsv(users = []) {
  const headers = ["ID", "Name", "Email or sign-in name", "Role", "Verified", "Stopped", "Created At"];
  const rows = users.map((u) => [
    u.id,
    u.name || "",
    getSignInName(u),
    u.role || "",
    u.verified ? "Yes" : "No",
    u.stoppedAt ? "Yes" : "No",
    u.createdAt || u.created_at || "",
  ]);
  return toCsv([headers, ...rows]);
}

export function exportUsersToCsv(users = []) {
  if (!Array.isArray(users) || users.length === 0) return;
  downloadCsv(buildUsersCsv(users), `gradewise_users_${new Date().toISOString().slice(0, 10)}.csv`);
}
