import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { classifySourceLink } from "./google-links.js";

const cases = JSON.parse(
  readFileSync(new URL("./google-links.cases.json", import.meta.url), "utf8")
) as Array<{ url: string; kind: string }>;

describe("classifySourceLink", () => {
  it.each(cases)("$url is $kind", ({ url, kind }) => {
    const link = classifySourceLink(url);
    expect(link.kind).toBe(kind);
    const isGoogleFile = ["drive_file", "google_doc", "google_slides", "google_sheet"].includes(kind);
    expect(link.fileId).toBe(isGoogleFile ? "1AbCdEfGhIjKlMnOp" : kind === "youtube" ? "aircAruvnKk" : undefined);
  });
});
