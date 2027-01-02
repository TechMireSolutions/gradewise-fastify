/** Reads the cells of an Excel file, one line for each row. */
import { tidyText } from "../text-excerpts.js";
import { attribute, openOfficeFile, readTargets, requirePart, walkXml } from "./office-xml.js";

/** Texts that cells share. Readings above Japanese words are left out. */
function readSharedTexts(xml = ""): string[] {
  const texts: string[] = [];
  let text = "";
  let isText = false;
  let isReading = false;
  walkXml(xml, {
    open: (name) => {
      if (name === "si") text = "";
      else if (name === "t") isText = true;
      else if (name === "rPh") isReading = true;
    },
    close: (name) => {
      if (name === "si") texts.push(text);
      else if (name === "t") isText = false;
      else if (name === "rPh") isReading = false;
    },
    text: (part) => {
      if (isText && !isReading) text += part;
    },
  });
  return texts;
}

/** Excel's own numbers for date formats. */
const isBuiltInDate = (format: number): boolean => (format >= 14 && format <= 17) || format === 22;

/** The cell styles that show a number as a date. */
function findDateStyles(xml = ""): Set<number> {
  const dateFormats = new Set<number>();
  const styles = new Set<number>();
  let isCells = false;
  let index = 0;
  walkXml(xml, {
    open: (name, tag) => {
      if (name === "numFmt") {
        const code = (attribute(tag, "formatCode") ?? "").replace(/"[^"]*"|\[[^\]]*\]|\\./g, "");
        if (/[yd]/i.test(code)) dateFormats.add(Number(attribute(tag, "numFmtId")));
      } else if (name === "cellXfs") isCells = true;
      else if (name === "xf" && isCells) {
        const format = Number(attribute(tag, "numFmtId"));
        if (isBuiltInDate(format) || dateFormats.has(format)) styles.add(index);
        index += 1;
      }
    },
    close: (name) => {
      if (name === "cellXfs") isCells = false;
    },
  });
  return styles;
}

const DAY_MS = 24 * 60 * 60_000;
/** Excel counts days from the end of 1899. */
const toDate = (days: number): string => new Date(Date.UTC(1899, 11, 30) + Math.floor(days) * DAY_MS).toISOString().slice(0, 10);

function readRows(xml: string, shared: readonly string[], dateStyles: ReadonlySet<number>): string[] {
  const rows: string[] = [];
  let cells: string[] = [];
  let type = "";
  let style = -1;
  let value = "";
  let isValue = false;
  walkXml(xml, {
    open: (name, tag) => {
      if (name === "row") cells = [];
      else if (name === "c") {
        type = attribute(tag, "t") ?? "";
        style = Number(attribute(tag, "s") ?? -1);
        value = "";
      } else if (name === "v" || name === "t") isValue = true;
    },
    close: (name) => {
      if (name === "v" || name === "t") isValue = false;
      else if (name === "row") {
        if (cells.length > 0) rows.push(cells.join(" | "));
      } else if (name === "c") {
        const number = Number(value);
        const text =
          type === "s" ? (shared[number] ?? "")
          : type === "b" ? (value === "1" ? "TRUE" : "FALSE")
          : type === "e" ? ""
          : type === "" && value && dateStyles.has(style) && number > 0 && number < 3_000_000 ? toDate(number)
          : value;
        if (text.trim()) cells.push(text.replace(/\s+/g, " ").trim());
      }
    },
    text: (part) => {
      if (isValue) value += part;
    },
  });
  return rows;
}

/** All sheets that are not hidden, each under its name. */
export function readSheets(buffer: Buffer): string {
  const parts = openOfficeFile(buffer, /^xl\/(?:workbook\.xml|_rels\/workbook\.xml\.rels|sharedStrings\.xml|styles\.xml|worksheets\/[^/]+\.xml)$/);
  const targets = readTargets(parts.get("xl/_rels/workbook.xml.rels"), "xl");
  const shared = readSharedTexts(parts.get("xl/sharedStrings.xml"));
  const dateStyles = findDateStyles(parts.get("xl/styles.xml"));
  const texts: string[] = [];
  walkXml(requirePart(parts, "xl/workbook.xml"), {
    open: (name, tag) => {
      if (name !== "sheet" || /hidden/i.test(attribute(tag, "state") ?? "")) return;
      const rows = readRows(parts.get(targets.get(attribute(tag, "r:id") ?? "") ?? "") ?? "", shared, dateStyles);
      if (rows.length > 0) texts.push(`# ${attribute(tag, "name") ?? "Sheet"}`, ...rows);
    },
  });
  return tidyText(texts.join("\n"));
}
