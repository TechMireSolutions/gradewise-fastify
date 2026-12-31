const MAX_FILE_BYTES = 2 * 1024 * 1024;

const ENCODING_MESSAGE =
  "The letters in this CSV file cannot be read. Upload the Excel file itself, or save it as “CSV UTF-8”.";

/** The text of a CSV file, which spreadsheets save as UTF-8 or, for "Unicode text", as UTF-16. */
export function decodeCsv(bytes) {
  const encoding = bytes[0] === 0xff && bytes[1] === 0xfe ? "utf-16le" : "utf-8";
  try {
    return new TextDecoder(encoding, { fatal: true }).decode(bytes);
  } catch {
    throw new Error(ENCODING_MESSAGE);
  }
}

/** Rows of CSV text or of cells copied from a spreadsheet. The separator is recognised. */
export async function readRowsFromText(text) {
  const { default: Papa } = await import("papaparse");
  return Papa.parse(text.trim(), { skipEmptyLines: "greedy" }).data;
}

async function readRowsFromExcel(file) {
  const { readSheet } = await import("read-excel-file/browser");
  try {
    return await readSheet(file);
  } catch (error) {
    console.error("Could not read the Excel file:", error);
    throw new Error("This Excel file cannot be read. It may be damaged or protected by a password.");
  }
}

/** Rows of the first sheet of an Excel file, or of a CSV file. The file is read here and never uploaded. */
export async function readRowsFromFile(file) {
  if (file.size > MAX_FILE_BYTES) throw new Error("This file is larger than 2 MB. Remove other sheets and pictures.");
  const extension = file.name.split(".").pop().toLowerCase();
  if (extension === "xlsx") return readRowsFromExcel(file);
  if (extension === "xls") throw new Error("This is an old Excel format. Save it as .xlsx or CSV first.");
  if (!["csv", "tsv", "txt"].includes(extension)) throw new Error("Choose an Excel (.xlsx) or CSV file.");
  return readRowsFromText(decodeCsv(new Uint8Array(await file.arrayBuffer())));
}
