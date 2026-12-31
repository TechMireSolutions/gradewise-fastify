/**
 * What an instructor's source link points to. The assessment form has the same
 * rules in `utils/sourceLinks.js`; both are tested with `google-links.cases.json`.
 */
export type SourceLinkKind =
  | "drive_file"
  | "google_doc"
  | "web"
  | "drive_folder"
  | "unsupported_google"
  | "invalid";

const FILE_ID = /^[a-zA-Z0-9_-]{10,128}$/;
const DRIVE_HOSTS = new Set(["drive.google.com", "docs.google.com", "drive.usercontent.google.com"]);

interface SourceLink {
  kind: SourceLinkKind;
  /** Set for "drive_file" and "google_doc". */
  fileId?: string;
}

export function classifySourceLink(rawUrl: string): SourceLink {
  let url: URL;
  try {
    url = new URL(rawUrl.trim());
  } catch {
    return { kind: "invalid" };
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return { kind: "invalid" };

  const host = url.hostname.toLowerCase();
  if (!DRIVE_HOSTS.has(host)) return { kind: "web" };

  // With several accounts, or a school account, Google adds /u/0/ or /a/school.edu/.
  const path = url.pathname.replace(/^\/a\/[^/]+(?=\/)/, "").replace(/\/u\/\d+(?=\/|$)/, "");
  const withId = (kind: SourceLinkKind, id: string | null | undefined): SourceLink | null =>
    id && FILE_ID.test(id) ? { kind, fileId: id } : null;

  if (/^\/(?:drive\/)?(?:folders|folderview)(?:\/|$)/.test(path)) return { kind: "drive_folder" };
  // Published documents are ordinary web pages.
  if (/^\/document\/d\/e\/[^/]+\/pub$/.test(path)) return { kind: "web" };

  return (
    withId("google_doc", path.match(/^\/document\/d\/([^/]+)/)?.[1]) ??
    withId("drive_file", path.match(/^\/file\/d\/([^/]+)/)?.[1]) ??
    (/^\/(?:open|uc|download)$/.test(path) ? withId("drive_file", url.searchParams.get("id")?.trim()) : null) ?? {
      kind: "unsupported_google",
    }
  );
}
