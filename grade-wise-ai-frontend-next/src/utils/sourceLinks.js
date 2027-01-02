/**
 * What an instructor's source link points to. The backend has the same rules in
 * `utils/google-links.ts`; both are tested with its `google-links.cases.json`.
 */

const FILE_ID = /^[a-zA-Z0-9_-]{10,128}$/;
const GOOGLE_HOSTS = new Set(["drive.google.com", "docs.google.com", "drive.usercontent.google.com"]);
const YOUTUBE_HOST = /^(?:(?:www|m|music)\.)?youtube(?:-nocookie)?\.com$/;
const VIDEO_ID = /^[\w-]{11}$/;

/** One video. Channels, playlists and search results are not. */
function isVideo(url, host) {
  const id =
    host === "youtu.be"
      ? url.pathname.split("/")[1]
      : (url.pathname.match(/^\/(?:shorts|live|embed|v)\/([^/]+)/)?.[1] ?? (url.pathname === "/watch" ? url.searchParams.get("v") : null));
  return VIDEO_ID.test(id ?? "");
}

/**
 * "drive_file", "google_doc", "google_slides", "google_sheet", "youtube", "web", "drive_folder",
 * "unsupported_google", "unsupported_youtube" or "invalid".
 */
export function getSourceLinkKind(rawUrl) {
  let url;
  try {
    url = new URL(String(rawUrl ?? "").trim());
  } catch {
    return "invalid";
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return "invalid";
  const host = url.hostname.toLowerCase();
  if (host === "youtu.be" || YOUTUBE_HOST.test(host)) return isVideo(url, host) ? "youtube" : "unsupported_youtube";
  if (!GOOGLE_HOSTS.has(host)) return "web";

  // With several accounts, or a school account, Google adds /u/0/ or /a/school.edu/.
  const path = url.pathname.replace(/^\/a\/[^/]+(?=\/)/, "").replace(/\/u\/\d+(?=\/|$)/, "");
  const isId = (id) => Boolean(id) && FILE_ID.test(id);

  if (/^\/(?:drive\/)?(?:folders|folderview)(?:\/|$)/.test(path)) return "drive_folder";
  // Published documents are ordinary web pages.
  if (/^\/(?:document|presentation|spreadsheets)\/d\/e\/[^/]+\/pub(?:html)?$/.test(path)) return "web";
  if (isId(path.match(/^\/document\/d\/([^/]+)/)?.[1])) return "google_doc";
  if (isId(path.match(/^\/presentation\/d\/([^/]+)/)?.[1])) return "google_slides";
  if (isId(path.match(/^\/spreadsheets\/d\/([^/]+)/)?.[1])) return "google_sheet";
  if (isId(path.match(/^\/file\/d\/([^/]+)/)?.[1])) return "drive_file";
  if (/^\/(?:open|uc|download)$/.test(path) && isId(url.searchParams.get("id")?.trim())) return "drive_file";
  return "unsupported_google";
}

const LINK_ERRORS = {
  invalid: "Enter a complete link that starts with https://",
  drive_folder: "This is a folder. Link to one file inside it instead.",
  unsupported_google: "Link to one file on Google Drive, or to a Google document, presentation or spreadsheet.",
  unsupported_youtube: "Link to one video. Channels and playlists cannot be read.",
};

/** Why a filled-in link can never be read, or null. */
export const getLinkError = (url) => LINK_ERRORS[getSourceLinkKind(url)] ?? null;

/** Whether a link probably has pages that a question block can be limited to. */
export function looksLikePdf(url) {
  const kind = getSourceLinkKind(url);
  return ["drive_file", "google_doc", "google_slides"].includes(kind) || (kind === "web" && /\.(?:pdf|pptx)$/i.test(new URL(url.trim()).pathname));
}
