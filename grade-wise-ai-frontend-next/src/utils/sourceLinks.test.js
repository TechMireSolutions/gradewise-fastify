import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { getLinkError, getSourceLinkKind, looksLikePdf } from "./sourceLinks.js";

const cases = JSON.parse(
  readFileSync(new URL("../../../grade-wise-ai-backend-fastify/src/utils/google-links.cases.json", import.meta.url), "utf8")
);

test("links are recognized exactly as the backend does", () => {
  for (const { url, kind } of cases) assert.equal(getSourceLinkKind(url), kind, url);
});

test("only links that can never be read are errors", () => {
  assert.equal(getLinkError("https://example.com/guide"), null);
  assert.equal(getLinkError("https://docs.google.com/document/d/1AbCdEfGhIjKlMnOp/edit"), null);
  assert.match(getLinkError("https://drive.google.com/drive/folders/1AbCdEfGhIjKlMnOp"), /folder/);
  assert.equal(getLinkError("https://youtu.be/aircAruvnKk"), null);
  assert.match(getLinkError("https://docs.google.com/forms/d/1AbCdEfGhIjKlMnOp/viewform"), /one file/);
  assert.match(getLinkError("https://www.youtube.com/@school"), /one video/);
  assert.match(getLinkError("example.com"), /https/);
});

test("PDF pages are offered for Drive files, Google Docs and web PDFs", () => {
  assert.equal(looksLikePdf("https://drive.google.com/file/d/1AbCdEfGhIjKlMnOp/view"), true);
  assert.equal(looksLikePdf("https://docs.google.com/document/d/1AbCdEfGhIjKlMnOp/edit"), true);
  assert.equal(looksLikePdf(" https://example.com/book.PDF?x=1 "), true);
  assert.equal(looksLikePdf("https://example.com/guide"), false);
  assert.equal(looksLikePdf(""), false);
});
