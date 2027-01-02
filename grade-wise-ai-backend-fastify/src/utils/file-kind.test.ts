import { zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { detectFile } from "./file-kind.js";

const bytes = (text: string) => Buffer.from(text.padEnd(64, "\0"), "latin1");
const zip = (name: string) => Buffer.from(zipSync({ [name]: new Uint8Array([1]) }));

describe("detectFile", () => {
  it.each([
    ["a PDF", bytes("%PDF-1.7"), "pdf", undefined],
    ["a JPEG", bytes("\xff\xd8\xff\xe0"), "picture", "image/jpeg"],
    ["a WebP", bytes("RIFF\x01\x02\x03\x04WEBP"), "picture", "image/webp"],
    ["a WAV", bytes("RIFF\x01\x02\x03\x04WAVE"), "audio", "audio/wav"],
    ["a WhatsApp voice note", bytes("OggS"), "audio", "audio/ogg"],
    ["an iPhone voice memo", bytes("\0\0\0\x20ftypM4A "), "audio", "audio/m4a"],
    ["an MP4", bytes("\0\0\0\x20ftypisom"), "video", "video/mp4"],
    ["an iPhone video", bytes("\0\0\0\x14ftypqt  "), "video", "video/quicktime"],
    ["an iPhone photo", bytes("\0\0\0\x18ftypheic"), "unknown", undefined],
    ["a Word file", zip("word/document.xml"), "word", undefined],
    ["slides", zip("ppt/presentation.xml"), "slides", undefined],
    ["a spreadsheet", zip("xl/workbook.xml"), "sheet", undefined],
    ["another archive", zip("setup.exe"), "unknown", undefined],
    ["an old Word file", bytes("\xd0\xcf\x11\xe0"), "old_office", undefined],
    ["an unknown file", Buffer.from([1, 2, 0, 4, 5]), "unknown", undefined],
  ])("recognises %s", (_name, buffer, kind, mediaType) => {
    expect(detectFile(buffer)).toEqual(mediaType ? { kind, mediaType } : { kind });
  });

  it("takes text in every script and encoding for text", () => {
    expect(detectFile(Buffer.from("روزہ فرض ہے۔\n\tText"))).toEqual({ kind: "text" });
    expect(detectFile(Buffer.from([0xe3, 0xd1, 0xcd, 0xc8, 0xc7]))).toEqual({ kind: "text" });
    expect(detectFile(Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from("Cells", "utf16le")]))).toEqual({ kind: "text" });
  });

  it("tells a browser's voice note from its video by what the website says", () => {
    const webm = bytes("\x1a\x45\xdf\xa3");
    expect(detectFile(webm, "audio/webm").kind).toBe("audio");
    expect(detectFile(webm, "application/octet-stream").kind).toBe("video");
  });
});
