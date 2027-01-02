/**
 * Tells what a downloaded file is from its first bytes. Its address and the type a website claims are
 * often wrong, and a file taken for text that is none fills an exam with garbage.
 */

export type FileKind =
  | "pdf"
  | "word"
  | "slides"
  | "sheet"
  | "picture"
  | "audio"
  | "video"
  | "text"
  /** Word, PowerPoint and Excel files from before 2007. */
  | "old_office"
  /** Other documents, such as e-books. */
  | "other_document"
  | "unknown";

export interface DetectedFile {
  kind: FileKind;
  /** As the AI needs it. Only for pictures, audio and video. */
  mediaType?: string;
}

/** This many bytes are enough to recognise everything but Office files, whose parts are listed anywhere. */
export const HEAD_BYTES = 4_096;
/** Text has line breaks and tabs, but hardly any other control characters. */
const MAX_CONTROL_SHARE = 0.01;

const media = (kind: "picture" | "audio" | "video", mediaType: string): DetectedFile => ({ kind, mediaType });

/** Files that start with fixed bytes. */
const SIGNATURES: ReadonlyArray<[bytes: string, file: DetectedFile]> = [
  ["%PDF-", { kind: "pdf" }],
  ["\x89PNG\r\n", media("picture", "image/png")],
  ["\xff\xd8\xff", media("picture", "image/jpeg")],
  ["ID3", media("audio", "audio/mpeg")],
  ["\xff\xfb", media("audio", "audio/mpeg")],
  ["\xff\xfa", media("audio", "audio/mpeg")],
  ["\xff\xf3", media("audio", "audio/mpeg")],
  ["\xff\xf2", media("audio", "audio/mpeg")],
  ["\xff\xf1", media("audio", "audio/aac")],
  ["\xff\xf9", media("audio", "audio/aac")],
  ["OggS", media("audio", "audio/ogg")],
  ["fLaC", media("audio", "audio/flac")],
  ["FLV\x01", media("video", "video/x-flv")],
  ["\x30\x26\xb2\x75", media("video", "video/wmv")],
  ["\x00\x00\x01\xba", media("video", "video/mpeg")],
  ["\x00\x00\x01\xb3", media("video", "video/mpeg")],
  ["\xd0\xcf\x11\xe0", { kind: "old_office" }],
  ["{\\rtf", { kind: "other_document" }],
];

/** Files whose type stands behind a general start: "RIFF" + size + type. */
const CONTAINERS: Record<string, DetectedFile> = {
  "RIFF:WAVE": media("audio", "audio/wav"),
  "RIFF:AVI ": media("video", "video/avi"),
  "RIFF:WEBP": media("picture", "image/webp"),
  "FORM:AIFF": media("audio", "audio/aiff"),
  "FORM:AIFC": media("audio", "audio/aiff"),
};

/** MP4 and its relatives name their type after "ftyp". */
function readMp4Brand(brand: string): DetectedFile {
  if (/^M4[AB] /.test(brand)) return media("audio", "audio/m4a");
  if (/^qt/.test(brand)) return media("video", "video/quicktime");
  if (/^3g/.test(brand)) return media("video", "video/3gpp");
  return /^(?:hei|hev|mif|msf|avi)/.test(brand) ? { kind: "unknown" } : media("video", "video/mp4");
}

const ZIP_PARTS: ReadonlyArray<[part: string, kind: FileKind]> = [
  ["word/document.xml", "word"],
  ["ppt/presentation.xml", "slides"],
  ["xl/workbook.xml", "sheet"],
  ["application/epub+zip", "other_document"],
  ["application/vnd.oasis.opendocument", "other_document"],
];

function isText(head: Buffer): boolean {
  let controls = 0;
  for (const byte of head) {
    if (byte === 0) return false;
    if (byte < 32 && byte !== 9 && byte !== 10 && byte !== 12 && byte !== 13 && byte !== 27) controls += 1;
  }
  return controls <= head.length * MAX_CONTROL_SHARE;
}

/** UTF-16 text is half zeros, but says at its start what it is. */
export const utf16Name = (buffer: Buffer): "utf-16le" | "utf-16be" | null =>
  buffer[0] === 0xff && buffer[1] === 0xfe ? "utf-16le" : buffer[0] === 0xfe && buffer[1] === 0xff ? "utf-16be" : null;

/** `buffer` is the whole file, or its beginning when it is audio or video. */
export function detectFile(buffer: Buffer, contentType = ""): DetectedFile {
  if (utf16Name(buffer)) return { kind: "text" };
  const head = buffer.subarray(0, HEAD_BYTES);
  const start = head.subarray(0, 16).toString("latin1");
  const known = SIGNATURES.find(([bytes]) => start.startsWith(bytes))?.[1] ?? CONTAINERS[`${start.slice(0, 4)}:${start.slice(8, 12)}`];
  if (known) return known;
  if (start.slice(4, 8) === "ftyp") return readMp4Brand(start.slice(8, 12));
  if (start.startsWith("\x1a\x45\xdf\xa3")) {
    // A voice note recorded in a browser has the same start as a WebM video.
    return contentType.startsWith("audio/") ? media("audio", "audio/webm") : media("video", "video/webm");
  }
  if (start.startsWith("PK\x03\x04")) return { kind: ZIP_PARTS.find(([part]) => buffer.includes(part))?.[1] ?? "unknown" };
  return { kind: isText(head) ? "text" : "unknown" };
}

/** Audio and video are not kept in memory: reading stops once this is true. */
export const isRecording = ({ kind }: DetectedFile): boolean => kind === "audio" || kind === "video";
