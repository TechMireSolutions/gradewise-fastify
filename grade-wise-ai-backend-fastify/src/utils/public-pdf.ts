/** Reads the text and draws the pages of PDFs. */
import { PDFParse } from "pdf-parse";
import { AppError } from "./errors.js";
import { repairPages } from "./pdf/text-layer.js";

/**
 * The text of each page, in reading order. Pages without text are kept as empty strings so that
 * `pages[i]` is always page number `i + 1` of the original document. Some may still have missing
 * letters: ask `isBrokenText`. A scan has no text on any page.
 */
export async function readPdfPages(buffer: Buffer): Promise<string[]> {
  // The parser takes over the memory it is given, so it gets a copy.
  const parser = new PDFParse({ data: new Uint8Array(buffer) });
  let pages: string[];
  try {
    const result = await parser.getText();
    pages = Array.isArray(result.pages)
      ? result.pages.map((page) => (page.text ?? "").trim())
      : result.text.split("\f").map((page) => page.trim());
  } catch {
    throw new AppError("PDF_UNREADABLE", "The PDF is damaged or protected with a password.", 422);
  } finally {
    await parser.destroy().catch(() => {});
  }
  return repairPages(pages);
}

/** Wide enough to read small print, and about what AI models look at before they shrink a picture. */
const PICTURE_WIDTH = 1_200;

/** Draws pages as PNG pictures. `draw` takes page numbers from 1. Call `close` when done. */
export function openPdfPictures(buffer: Buffer): { draw: (pageNumbers: number[]) => Promise<Uint8Array[]>; close: () => Promise<void> } {
  const parser = new PDFParse({ data: new Uint8Array(buffer) });
  const drawNow = async (pageNumbers: number[]): Promise<Uint8Array[]> => {
    const { pages } = await parser.getScreenshot({
      partial: pageNumbers,
      desiredWidth: PICTURE_WIDTH,
      imageBuffer: true,
      imageDataUrl: false,
    });
    return pages.map(({ data }) => data);
  };
  // The parser breaks when it is asked twice at once, so each request waits for the one before.
  let last: Promise<unknown> = Promise.resolve();
  return {
    draw: (pageNumbers) => {
      const drawing = last.then(() => drawNow(pageNumbers));
      last = drawing.catch(() => {});
      return drawing;
    },
    close: () => parser.destroy().catch(() => {}),
  };
}
