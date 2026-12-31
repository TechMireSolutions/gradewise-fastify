/**
 * What an instructor's source link points to. The backend has the same rules in
 * `utils/google-links.ts`; both are tested with its `google-links.cases.json`.
 */

const FILE_ID = /^[a-zA-Z0-9_-]{10,128}$/;
const GOOGLE_HOSTS = new Set(["drive.google.com", "docs.google.com", "drive.usercontent.google.com"]);

/** "drive_file", "google_doc", "web", "drive_folder", "unsupported_google" or "invalid". */
export function getSourceLinkKind(rawUrl) {
  let url;
  try {
    url = new URL(String(rawUrl ?? "").trim());
  } catch {
    return "invalid";
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return "invalid";
  if (!GOOGLE_HOSTS.has(url.hostname.toLowerCase())) return "web";

  // With several accounts, or a school account, Google adds /u/0/ or /a/school.edu/.
  const path = url.pathname.replace(/^\/a\/[^/]+(?=\/)/, "").replace(/\/u\/\d+(?=\/|$)/, "");
  const isId = (id) => Boolean(id) && FILE_ID.test(id);

  if (/^\/(?:drive\/)?(?:folders|folderview)(?:\/|$)/.test(path)) return "drive_folder";
  // Published documents are ordinary web pages.
  if (/^\/document\/d\/e\/[^/]+\/pub$/.test(path)) return "web";
  if (isId(path.match(/^\/document\/d\/([^/]+)/)?.[1])) return "google_doc";
  if (isId(path.match(/^\/file\/d\/([^/]+)/)?.[1])) return "drive_file";
  if (/^\/(?:open|uc|download)$/.test(path) && isId(url.searchParams.get("id")?.trim())) return "drive_file";
  return "unsupported_google";
}

const LINK_ERRORS = {
  invalid: "Enter a complete link that starts with https://",
  drive_folder: "This is a folder. Link to one file inside it instead.",
  unsupported_google:
    "Only PDFs on Google Drive and Google Docs can be read. Save this file as a PDF and link to that.",
};

/** Why a filled-in link can never be read, or null. */
export const getLinkError = (url) => LINK_ERRORS[getSourceLinkKind(url)] ?? null;

/** Whether a link probably has pages that a question block can be limited to. */
export function looksLikePdf(url) {
  const kind = getSourceLinkKind(url);
  return kind === "drive_file" || kind === "google_doc" || (kind === "web" && /\.pdf$/i.test(new URL(url.trim()).pathname));
}
