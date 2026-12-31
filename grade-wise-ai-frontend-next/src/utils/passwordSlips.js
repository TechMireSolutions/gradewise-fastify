import { setReportFonts, writeText } from "./reportText.js";

const PAGE_MARGIN = 12;
const COLUMNS = 2;
const ROWS = 6;
const SLIP_WIDTH = (210 - 2 * PAGE_MARGIN) / COLUMNS;
const SLIP_HEIGHT = (297 - 2 * PAGE_MARGIN) / ROWS;
const PADDING = 6;
const BLACK = [0, 0, 0];
const GRAY = [90, 90, 90];
const STARTS_RTL = /^\P{L}*\p{Script=Arabic}/u;

const SMALLEST_SIZE = 5;

/** Makes the font smaller until `text` fits: an address that is cut off is of no use. */
function shrinkToFit(doc, text, size) {
  let fitted = size;
  doc.setFontSize(fitted);
  while (fitted > SMALLEST_SIZE && doc.getTextWidth(text) > SLIP_WIDTH - 2 * PADDING) {
    fitted -= 0.5;
    doc.setFontSize(fitted);
  }
}

/** Shortens `text` to the width of a slip in the current font. */
function fitText(doc, text) {
  const width = SLIP_WIDTH - 2 * PADDING;
  if (doc.getTextWidth(text) <= width) return text;
  let end = text.length;
  while (end > 1 && doc.getTextWidth(`${text.slice(0, end)}...`) > width) end -= 1;
  return `${text.slice(0, end)}...`;
}

/** Saves a PDF with one slip per student, to be cut apart and handed out. */
export async function downloadPasswordSlips(credentials, signInUrl) {
  const { default: jsPDF } = await import("jspdf");
  const doc = new jsPDF();
  const nameFont = (await setReportFonts(doc, credentials.map(({ name }) => name).join(" "), false)) ?? "helvetica";

  const write = (text, x, y, { font = "helvetica", size = 9, color = GRAY }) => {
    doc.setFont(font, "normal");
    shrinkToFit(doc, text, size);
    doc.setTextColor(...color);
    doc.text(fitText(doc, text), x, y);
  };

  credentials.forEach(({ name, signInName, password }, index) => {
    const position = index % (COLUMNS * ROWS);
    if (index > 0 && position === 0) doc.addPage();
    const left = PAGE_MARGIN + (position % COLUMNS) * SLIP_WIDTH;
    const top = PAGE_MARGIN + Math.floor(position / COLUMNS) * SLIP_HEIGHT;

    doc.setDrawColor(170);
    doc.setLineDashPattern([1.5, 1.5], 0);
    doc.rect(left, top, SLIP_WIDTH, SLIP_HEIGHT);

    const x = left + PADDING;
    doc.setFont(nameFont, "normal");
    doc.setFontSize(12);
    doc.setTextColor(...BLACK);
    const isRtl = STARTS_RTL.test(name);
    writeText(doc, fitText(doc, name), isRtl ? left + SLIP_WIDTH - PADDING : x, top + 9, isRtl ? { align: "right" } : {});
    write(`Sign in at ${signInUrl}`, x, top + 16, {});
    write(signInName.includes("@") ? "Email" : "Sign-in name", x, top + 22.5, { size: 7.5 });
    write(signInName, x, top + 26.5, { font: "courier", size: 9.5, color: BLACK });
    write("Temporary password", x, top + 32, { size: 7.5 });
    write(password, x, top + 37, { font: "courier", size: 13, color: BLACK });
    write("You choose your own password when you first sign in.", x, top + 42, { size: 7 });
  });

  doc.save("temporary_passwords.pdf");
}
