import { Document, HeadingLevel, Packer, Paragraph, Table, TableCell, TableRow, TextRun } from "docx";
import { strToU8, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { openOfficeFile, walkXml } from "./office-xml.js";
import { readSheets } from "./sheet.js";
import { readSlides } from "./slides.js";
import { readWord } from "./word.js";

const zip = (files: Record<string, string>) =>
  Buffer.from(zipSync(Object.fromEntries(Object.entries(files).map(([name, text]) => [name, strToU8(text)]))));
const rels = (...targets: string[]) =>
  `<Relationships>${targets.map((target, i) => `<Relationship Id="r${i + 1}" Target="${target}"/>`).join("")}</Relationships>`;

describe("readWord", () => {
  it("reads headings, paragraphs and tables of a real file", async () => {
    const cell = (text: string) => new TableCell({ children: [new Paragraph(text)] });
    const file = await Packer.toBuffer(
      new Document({
        sections: [
          {
            children: [
              new Paragraph({ text: "روزہ", heading: HeadingLevel.HEADING_2 }),
              new Paragraph({ children: [new TextRun("روزہ "), new TextRun({ text: "فرض", bold: true }), new TextRun(" ہے۔ A & B")] }),
              new Table({ rows: [new TableRow({ children: [cell("Name"), cell("Year")] }), new TableRow({ children: [cell("Ali"), cell("600")] })] }),
              new Paragraph("End"),
            ],
          },
        ],
      })
    );
    expect(readWord(file)).toBe("## روزہ\nروزہ فرض ہے۔ A & B\nName | Year\nAli | 600\nEnd");
  });

  it("leaves out deleted text and the second copy of text boxes", () => {
    const xml = `<w:p><w:r><w:t>Kept</w:t></w:r><w:del><w:r><w:delText>Gone</w:delText></w:r></w:del>
      <mc:Choice><w:t> box</w:t></mc:Choice><mc:Fallback><w:t> box</w:t></mc:Fallback></w:p>`;
    expect(readWord(zip({ "word/document.xml": xml }))).toBe("Kept box");
  });

  it("refuses a damaged file and one that unpacks to too much", () => {
    expect(() => readWord(Buffer.from("PK\x03\x04 nothing"))).toThrow(expect.objectContaining({ code: "FILE_UNREADABLE" }));
    expect(() => readWord(zip({ "word/other.xml": "" }))).toThrow(expect.objectContaining({ code: "FILE_UNREADABLE" }));
    const bomb = zip({ "word/document.xml": " ".repeat(41 * 1024 * 1024) });
    expect(bomb.length).toBeLessThan(100_000);
    expect(() => readWord(bomb)).toThrow(expect.objectContaining({ code: "URL_TOO_LARGE" }));
  });
});

describe("readSlides", () => {
  const box = (text: string, type = "") => `<p:sp><p:nvPr>${type && `<p:ph type="${type}"/>`}</p:nvPr><a:p><a:r><a:t>${text}</a:t></a:r></a:p></p:sp>`;

  it("follows the order of the show, and keeps the numbers of hidden slides", () => {
    const file = zip({
      "ppt/presentation.xml": `<p:sldIdLst><p:sldId id="1" r:id="r2"/><p:sldId id="2" r:id="r3"/><p:sldId id="3" r:id="r1"/></p:sldIdLst>`,
      "ppt/_rels/presentation.xml.rels": rels("slides/slide1.xml", "slides/slide2.xml", "/ppt/slides/slide3.xml"),
      "ppt/slides/slide1.xml": `<p:sld>${box("Last")}</p:sld>`,
      "ppt/slides/slide2.xml": `<p:sld>${box("Cells", "title")}${box("Small units")}${box("7", "sldNum")}${box("My school", "ftr")}</p:sld>`,
      "ppt/slides/slide3.xml": `<p:sld show="0">${box("Hidden")}</p:sld>`,
    });
    expect(readSlides(file)).toEqual(["# Cells\nSmall units", "", "Last"]);
  });
});

describe("readSheets", () => {
  it("reads texts, numbers and dates of the visible sheets", () => {
    const file = zip({
      "xl/workbook.xml": `<sheets><sheet name="Kings" r:id="r1"/><sheet name="Notes" state="hidden" r:id="r2"/></sheets>`,
      "xl/_rels/workbook.xml.rels": rels("worksheets/sheet1.xml", "worksheets/sheet2.xml"),
      "xl/sharedStrings.xml": `<sst><si><t>Name</t></si><si><r><t>Ak</t></r><r><t>bar</t></r></si></sst>`,
      "xl/styles.xml": `<numFmts><numFmt numFmtId="170" formatCode="dd/mm/yyyy"/></numFmts><cellXfs><xf numFmtId="0"/><xf numFmtId="170"/></cellXfs>`,
      "xl/worksheets/sheet1.xml": `<row><c t="s"><v>0</v></c><c t="inlineStr"><is><t>Born</t></is></c></row>
        <row><c t="s"><v>1</v></c><c s="1"><v>45292</v></c><c s="0"><v>45292</v></c><c t="e"><v>#REF!</v></c><c/></row><row></row>`,
      "xl/worksheets/sheet2.xml": `<row><c><v>1</v></c></row>`,
    });
    expect(readSheets(file)).toBe("# Kings\nName | Born\nAkbar | 2024-01-01 | 45292");
  });
});

it("stays fast on XML that is not well formed", () => {
  for (const piece of ["<", "<w:t", '<a b="', "<a>", "&"]) {
    const start = performance.now();
    walkXml(piece.repeat(1_000_000 / piece.length), {});
    expect(performance.now() - start).toBeLessThan(2_000);
  }
  expect(openOfficeFile(zip({ "a.xml": "x" }), /b/).size).toBe(0);
});
