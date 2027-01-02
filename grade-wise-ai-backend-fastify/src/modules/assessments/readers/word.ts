/** Reads the text of a Word file. Word breaks pages only when it prints, so there are no page numbers. */
import { tidyText } from "../text-excerpts.js";
import { attribute, openOfficeFile, requirePart, walkXml } from "./office-xml.js";

const HEADING_STYLE = /^(?:heading|title|subtitle|titre|überschrift)[\s-]?(\d)?/i;

export function readWord(buffer: Buffer): string {
  const xml = requirePart(openOfficeFile(buffer, /^word\/document\.xml$/), "word/document.xml");
  const lines: string[] = [];
  let line = "";
  let heading = 0;
  let isText = false;
  let cellDepth = 0;
  /** Text boxes are in the file twice, the second time for old versions of Word. */
  let copies = 0;
  const endLine = () => {
    if (line.trim()) lines.push(heading ? `${"#".repeat(heading)} ${line.trim()}` : line);
    line = "";
    heading = 0;
  };

  walkXml(xml, {
    open: (name, tag) => {
      if (name === "mc:Fallback") copies += 1;
      else if (name === "w:t" || name === "m:t") isText = true;
      else if (name === "w:tab") line += " ";
      else if (name === "w:br" || name === "w:cr") line += cellDepth ? " " : "\n";
      else if (name === "w:tc") cellDepth += 1;
      else if (name === "w:pStyle") {
        const style = HEADING_STYLE.exec(attribute(tag, "w:val") ?? "");
        if (style && !cellDepth) heading = Math.min(6, Number(style[1] ?? 1) || 1);
      }
    },
    close: (name) => {
      if (name === "mc:Fallback") copies -= 1;
      else if (name === "w:t" || name === "m:t") isText = false;
      else if (name === "w:tc") {
        cellDepth -= 1;
        line = `${line.trimEnd()} | `;
      } else if (name === "w:tr") {
        line = line.replace(/[\s|]+$/, "");
        if (!cellDepth) endLine();
      } else if (name === "w:p") {
        if (cellDepth) line += " ";
        else endLine();
      }
    },
    text: (text) => {
      if (isText && !copies) line += text;
    },
  });
  endLine();
  return tidyText(lines.join("\n"));
}
