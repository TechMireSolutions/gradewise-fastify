/** What a source link holds once it has been read. */
import type { EphemeralProviderConfig } from "../../ai/generate.js";
import type { UnreadReason } from "./page-pictures.js";

export const SOURCE_KINDS = ["web_page", "pdf", "google_doc", "word", "slides", "sheet", "picture", "recording"] as const;
export type SourceKind = (typeof SOURCE_KINDS)[number];

export type SourceContent = { kind: SourceKind; name: string } & (
  | {
      type: "pages";
      /** The text of each page, repaired or read from a picture of it where the file has none or has it damaged. */
      pages: string[];
      /** The same pages without what is not content. */
      cleanPages: string[];
      /** Pages left out, such as contents and references. */
      skippedPages: number;
      /** Numbers of the pages that have to be read from a picture, but were not. */
      unreadPages: number[];
      unreadReason?: UnreadReason;
    }
  | {
      type: "text";
      text: string;
      /** All that a visitor of a web page sees, to show what was left out. */
      wholeText?: string;
    }
);

export interface ReadOptions {
  /** Whether pages without readable text may be read by AI, which costs money. Otherwise they are only counted. */
  askAi: boolean;
  /** The key that pays for it. The platform's without one. */
  ephemeralProvider?: EphemeralProviderConfig;
  /** Nobody is waiting: read everything, however long it takes. */
  isBackground?: boolean;
  onProgress?: (share: number) => void;
}
