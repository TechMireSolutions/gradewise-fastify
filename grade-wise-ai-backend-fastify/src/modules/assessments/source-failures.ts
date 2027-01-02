/** Explains to the instructor why a source link could not be read, and what to do about it. */
import { AppError } from "../../utils/errors.js";
import { classifySourceLink } from "../../utils/google-links.js";

export interface FailedLink {
  url: string;
  reason: string;
  /** What the instructor can do about it. */
  message: string;
  /** The same link may work in a few minutes. */
  isTemporary: boolean;
}

type Failure = Omit<FailedLink, "url" | "isTemporary"> & { isTemporary?: boolean };

const SHARE_HINT = "Set sharing to “Anyone with the link”, then check again.";
const PICTURE_KEYS = "a Gemini, OpenAI, Claude or Mistral key";
const FAILURES: Record<string, Failure> = {
  INVALID_URL: { reason: "invalid", message: "This is not a complete web address." },
  DRIVE_FOLDER: { reason: "folder", message: "This is a folder. Link to one file inside it instead." },
  UNSUPPORTED_GOOGLE: {
    reason: "unsupported",
    message: "Link to one file on Google Drive, or to a Google document, presentation or spreadsheet.",
  },
  UNSUPPORTED_YOUTUBE: { reason: "unsupported", message: "Link to one video. Channels and playlists cannot be read." },
  URL_PRIVATE: { reason: "private", message: `This link is private. ${SHARE_HINT}` },
  WEBSITE_REFUSED: {
    reason: "private",
    message: "This website needs a sign-in or does not let other programs read it. Link to another page, or to a PDF.",
  },
  VIDEO_PRIVATE: {
    reason: "private",
    message: "This video is private, deleted or not open to other websites. Only public YouTube videos can be read.",
  },
  URL_BUSY: {
    reason: "busy",
    message: "This website is limiting requests right now. Try again in a few minutes.",
    isTemporary: true,
  },
  URL_NOT_FOUND: { reason: "not_found", message: "Nothing was found at this link. It may have been deleted or moved." },
  URL_TOO_LARGE: { reason: "too_large", message: "This file is over 20 MB. Link to a smaller one, such as single chapters." },
  PICTURE_TOO_LARGE: { reason: "too_large", message: "This picture is over 10 MB. Link to a smaller copy of it." },
  URL_NOT_ALLOWED: { reason: "blocked", message: "This address is not on the public internet." },
  DNS_RESOLUTION_FAILED: { reason: "not_found", message: "No website was found at this address. Check it for typing mistakes." },
  TOO_MANY_REDIRECTS: { reason: "unreadable", message: "This link keeps forwarding to other pages. Link to the final page." },
  PDF_NO_TEXT: {
    reason: "no_text",
    message:
      `This contains only pictures of text (a scan or a photo). The AI can read them, but that needs ${PICTURE_KEYS}. ` +
      "Add one, or link to a file with text that can be selected.",
  },
  PDF_BROKEN_TEXT: {
    reason: "broken_text",
    message:
      "The letters of this PDF are damaged, although it looks right: programs such as Canva save Urdu and Arabic like this. " +
      `The AI can read pictures of its pages instead, but that needs ${PICTURE_KEYS}. ` +
      "Add one, or link to the same text in Google Docs or in a PDF saved from Word.",
  },
  PDF_READING_FAILED: {
    reason: "reading_failed",
    message:
      "This file has to be read from pictures of its pages, and the AI could not do that just now. " +
      "Try again in a few minutes, or link to the same text in Google Docs.",
    isTemporary: true,
  },
  PDF_UNREADABLE: { reason: "unreadable", message: "This PDF is damaged or protected with a password." },
  FILE_UNREADABLE: { reason: "unreadable", message: "This file is damaged or protected with a password." },
  FILE_NO_TEXT: { reason: "no_text", message: "Almost no text was found in this file." },
  PAGE_NO_TEXT: {
    reason: "no_text",
    message: "Almost no text was found on this page. It may need a sign-in, or build its text in the browser.",
  },
  OLD_OFFICE: {
    reason: "unsupported",
    message: "This is an old Office file (.doc, .ppt or .xls). Save it as .docx, .pptx, .xlsx or PDF and link to that.",
  },
  URL_NOT_SUPPORTED: {
    reason: "unsupported",
    message: "This kind of file cannot be read. Save it as a PDF or a Word file (.docx) and link to that.",
  },
  DRIVE_BUSY: {
    reason: "busy",
    message: "Google is limiting downloads of this file right now. Try again later.",
    isTemporary: true,
  },
  RECORDING_NOT_READ: {
    reason: "not_read",
    message: "Audio and video are read after saving. Open the assessment for editing and save it once.",
  },
  STILL_READING: { reason: "still_reading", message: "This source is still being read. It is used as soon as it is ready.", isTemporary: true },
  RECORDING_NO_KEY: {
    reason: "no_reader",
    message: "Only Gemini can listen to audio and watch videos. Add a Gemini key, then read this source again.",
  },
  RECORDING_TOO_LONG: { reason: "too_large", message: "This recording is longer than 3 hours. Link to a shorter part of it." },
  RECORDING_TOO_LARGE: { reason: "too_large", message: "This recording is over 500 MB. Link to a shorter or smaller one." },
  RECORDING_LIMIT: {
    reason: "too_large",
    message: "The recordings of this assessment are longer than 3 hours together. Add your own Gemini key for more, or link to fewer.",
  },
  RECORDING_FAILED: {
    reason: "reading_failed",
    message: "The AI could not listen to this recording just now. Read it again in a few minutes.",
    isTemporary: true,
  },
  RECORDING_PUBLISHED: {
    reason: "blocked",
    message:
      "Google does not let its AI write down this recording word for word, because it is published work. " +
      "Link to another lesson, to your own recording, or to a text about the same subject.",
  },
  RECORDING_SILENT: { reason: "no_text", message: "No speech and no text was found in this recording." },
  KEY_PROBLEM: {
    reason: "no_reader",
    message: "The AI key that pays for this assessment does not work at the moment. Fix it, then read this source again.",
  },
};
const UNREACHABLE: Failure = {
  reason: "unreachable",
  message: "The website did not answer. Try again in a few minutes.",
  isTemporary: true,
};

/** The code to remember a failure by. `describeFailure` explains it. */
export function failureCode(url: string, error: unknown): string {
  const code = error instanceof AppError ? error.code : "";
  if (code === "URL_PRIVATE" && classifySourceLink(url).kind === "web") return "WEBSITE_REFUSED";
  return code in FAILURES ? code : "URL_FETCH_FAILED";
}

export const describeFailure = (url: string, code: string): FailedLink => ({
  url,
  isTemporary: false,
  ...(FAILURES[code] ?? UNREACHABLE),
});

export const toFailedLink = (url: string, error: unknown): FailedLink => describeFailure(url, failureCode(url, error));
