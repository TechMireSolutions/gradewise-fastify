import { downloadUrl } from "./downloadUrl.js";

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

export function buildUsersCsv(users = []) {
  const headers = ["ID", "Name", "Email", "Role", "Verified", "Created At"];
  const rows = users.map((u) => [
    escapeCsvField(u.id),
    escapeCsvField(u.name || ""),
    escapeCsvField(u.email || ""),
    escapeCsvField(u.role || ""),
    u.verified ? "Yes" : "No",
    escapeCsvField(u.createdAt || u.created_at || ""),
  ]);
  return [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
}

export function exportUsersToCsv(users = []) {
  if (!Array.isArray(users) || users.length === 0) return;
  const csvContent = buildUsersCsv(users);
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  downloadUrl(url, `gradewise_users_${new Date().toISOString().slice(0, 10)}.csv`);
  URL.revokeObjectURL(url);
}
