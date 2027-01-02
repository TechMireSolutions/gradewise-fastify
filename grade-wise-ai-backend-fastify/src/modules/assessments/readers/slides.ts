/** Reads the text of each slide of a PowerPoint file. */
import { tidyText } from "../text-excerpts.js";
import { attribute, openOfficeFile, readTargets, requirePart, walkXml } from "./office-xml.js";

/** Boxes that repeat on every slide. */
const SMALL_PRINT = /^(?:sldNum|dt|ftr|hdr)$/;
const TITLE = /^(?:title|ctrTitle)$/;

function readSlide(xml: string): string {
  const lines: string[] = [];
  let line = "";
  let box = "";
  let isText = false;
  let cellDepth = 0;
  const endLine = () => {
    if (line.trim() && !SMALL_PRINT.test(box)) lines.push(TITLE.test(box) ? `# ${line.trim()}` : line);
    line = "";
  };
  walkXml(xml, {
    open: (name, tag) => {
      if (name === "p:sp") box = "";
      else if (name === "p:ph") box = attribute(tag, "type") ?? "";
      else if (name === "a:t" || name === "m:t") isText = true;
      else if (name === "a:br") line += " ";
      else if (name === "a:tc") cellDepth += 1;
    },
    close: (name) => {
      if (name === "a:t" || name === "m:t") isText = false;
      else if (name === "a:tc") {
        cellDepth -= 1;
        line = `${line.trimEnd()} | `;
      } else if (name === "a:tr") {
        line = line.replace(/[\s|]+$/, "");
        endLine();
      } else if (name === "a:p") {
        if (cellDepth) line += " ";
        else endLine();
      } else if (name === "p:sp") box = "";
    },
    text: (text) => {
      if (isText) line += text;
    },
  });
  return tidyText(lines.join("\n"));
}

/** The slides in the order they are shown. Hidden ones are empty, so that the numbers stay right. */
export function readSlides(buffer: Buffer): string[] {
  const parts = openOfficeFile(buffer, /^ppt\/(?:presentation\.xml|_rels\/presentation\.xml\.rels|slides\/slide\d+\.xml)$/);
  const targets = readTargets(parts.get("ppt/_rels/presentation.xml.rels"), "ppt");
  const slides: string[] = [];
  walkXml(requirePart(parts, "ppt/presentation.xml"), {
    open: (name, tag) => {
      if (name !== "p:sldId") return;
      const xml = parts.get(targets.get(attribute(tag, "r:id") ?? "") ?? "") ?? "";
      slides.push(/<p:sld\b[^>]*\sshow="(?:0|false)"/.test(xml) ? "" : readSlide(xml));
    },
  });
  return slides;
}
