import PDFDocument from "pdfkit";
import { AppError } from "../errors.js";

/** The bytes of a JPEG data URL. Throws a 422 when they are not an image the PDF can hold. */
export function decodeLogo(dataUrl: string): Buffer {
  const logo = Buffer.from(dataUrl.slice(dataUrl.indexOf(",") + 1), "base64");
  try {
    const isJpeg = logo[0] === 0xff && logo[1] === 0xd8;
    if (!isJpeg) throw new Error("Not a JPEG file");
    const reader = new PDFDocument() as unknown as {
      openImage: (source: Buffer) => { width?: number; height?: number };
    };
    const { width, height } = reader.openImage(logo);
    if (!width || !height) throw new Error("The image has no size");
  } catch {
    throw new AppError("INVALID_LOGO", "The logo could not be read. Please choose another image.", 422);
  }
  return logo;
}
