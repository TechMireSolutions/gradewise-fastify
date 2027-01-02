import { describe, expect, it } from "vitest";
import { htmlTitle, htmlToText, isBlockPage, wholeHtmlText } from "./html-text.js";

const body = "<p>Cells are the smallest unit of life. Most of them are far too small to see.</p>".repeat(10);

describe("htmlToText", () => {
  it("leaves out what is not content and keeps symbols", () => {
    const html = "<HEADER>x</HEADER>5 &lt; 6 &#8211; İ<script>if (a < b) {}</script > yes<!-- no --> <style>p{}</style>&copy; end";
    expect(htmlToText(html)).toBe("5 < 6 – İ yes end");
    expect(htmlTitle("<head><title>A &amp; B</title>")).toBe("A & B");
  });

  it("uses the main part of the page, unless it is almost empty", () => {
    expect(htmlToText(`<div>Shop</div><main>${body}</main><div>Contact us</div>`)).not.toMatch(/Shop|Contact/);
    expect(htmlToText(`<main>Loading</main><div>${body}</div>`)).toContain("Cells are");
  });

  it("does not show page code from an attribute that contains >", () => {
    expect(htmlToText(`<p data-x='{"a":"<ref>x</ref>"}'>Seen</p>`)).toBe("Seen");
    expect(htmlToText(`<p title="never closed>One</p><p>Two</p>`)).toContain("Two");
  });

  it("keeps headings, paragraphs, table rows and powers", () => {
    const html = "<h2>Water</h2><p>H<sub>2</sub>O is <b>wet</b>.</p><table><tr><td>a</td><td>b</td></tr><tr><td>c</td></tr></table>x<sup>2</sup> in the 18<sup>th</sup>";
    expect(htmlToText(html)).toBe("## Water\nH2O is wet.\na b\nc\nx^2 in the 18th");
  });

  it("removes menus and footnote marks, but keeps links inside sentences and short lists", () => {
    const link = (text: string) => `<a href="/x">${text}</a>`;
    const html = `<ul>${["Home", "News", "Shop"].map((text) => `<li>${link(text)}</li>`).join("")}</ul>
      ${body}<p>A ${link("cell")} has a wall<sup>${link("[12]")}</sup>.</p>`;
    expect(htmlToText(html)).not.toMatch(/Home|News|Shop|12/);
    expect(htmlToText(html)).toContain("A cell has a wall.");
  });

  it.each([
    ["## References", "h2"],
    ["حوالہ جات", "h2"],
    ["المراجع", "h2"],
    ["منابع", "h2"],
    ["References", "p"],
  ])("leaves out the list under %s, but not the next section", (title, tag) => {
    const entries = "<li>Smith, A. Cells. 2019.</li><li>Khan, B. Life. 2021.</li>";
    const html = `${body}<${tag}>${title.replace("## ", "")}</${tag}><ol>${entries}</ol><h2>Exercises</h2><p>Draw a cell.</p>`;
    const text = htmlToText(html);
    expect(text).not.toContain("Smith");
    expect(text).toContain("Draw a cell.");
  });

  it("keeps a section that is only named like a reference list", () => {
    expect(htmlToText(`${body}<h2>Index</h2><p>An index speeds up a search in a table.</p>`)).toContain("speeds up");
  });

  it("keeps the text when almost all of it looks like garbage", () => {
    const html = `<ul>${"<li><a href='/x'>The history of cells</a></li>".repeat(20)}</ul>`;
    expect(htmlToText(html)).toContain("The history of cells");
  });

  it("leaves out boxes that are marked as menus, adverts or hidden, with all that is inside them", () => {
    const html = `<div class="cookie-banner"><div>We use cookies</div>Accept</div><div role="navigation">Home</div>
      <div class="page has-ads"><p hidden>Secret</p>${body}<section class="related-rates">Related rates are derivatives.</section></div>
      <ul class="ad-slot"><li>Buy now</li></ul><p>Last line.</p>`;
    const text = htmlToText(html);
    expect(text).not.toMatch(/cookies|Accept|Home|Secret|Buy now/);
    expect(text).toMatch(/Cells are[^]*Related rates are[^]*Last line/);
  });

  it("does not hide the rest of a page behind a box that never ends", () => {
    expect(htmlToText(`<div class="modal">${body}`)).toContain("Cells are");
  });

  it("removes a menu in one line, but not a sentence full of links", () => {
    const links = ["HTML", "CSS", "SQL", "PHP", "JAVA", "GO"].map((name) => `<a href="/x">${name}</a>`);
    const text = htmlToText(`${links.join(" ")}<p>❮</p>${body}<p>We teach ${links.join(", ")}.</p>`);
    expect(text).not.toMatch(/HTML CSS|❮/);
    expect(text).toContain("We teach HTML, CSS, SQL");
  });

  it.each([
    "Copyright 1999-2026 by W3Schools.",
    "© BBC",
    "All Rights Reserved.",
    "جملہ حقوق بحق ناشر محفوظ ہیں",
    "جميع الحقوق محفوظة",
    "کلیه حقوق این سایت محفوظ است",
    "You accept our terms of use, cookies and privacy policy.",
  ])("leaves out the legal line %s", (line) => {
    expect(htmlToText(`${body}<p>${line}</p>`)).not.toContain(line);
  });

  it("leaves out the banner above the title and headings without anything below them", () => {
    const text = htmlToText(`<p>Sign in</p><h1>Cells</h1><h2>Parts</h2><h3>Walls</h3>${body}<h4>Top tutorials</h4><h4>Top examples</h4>`);
    expect(text).toMatch(/^# Cells\n## Parts\n### Walls\nCells are/);
    expect(text).not.toMatch(/Sign in|Top/);
    expect(htmlToText(`${body}<h1>Shop</h1><p>Buy</p>`)).toContain("Cells are");
  });

  it("keeps a lesson about copyright", () => {
    const line = "Copyright is the right of an author to decide who may copy a work.";
    expect(htmlToText(`${body}<p>${line}</p>`)).toContain(line);
  });

  it("can show what a visitor saw", () => {
    expect(wholeHtmlText(`<nav>Home</nav><script>x()</script>${body}`)).toMatch(/^Home\nCells/);
  });

  it("knows a page that only refuses programs", () => {
    expect(isBlockPage("Client Challenge\nA required part of this site couldn’t load.")).toBe(true);
    expect(isBlockPage("Verify you are human by completing the action below.")).toBe(true);
    expect(isBlockPage(`To run this, enable JavaScript. ${"Functions take arguments. ".repeat(80)}`)).toBe(false);
  });

  it("keeps the lines of a text file", () => {
    expect(htmlToText("One\nTwo &amp; three")).toBe("One\nTwo & three");
  });

  it.each(["<nav>", "<!--", "<", "<title>", "&a", "<script", "<p>References</p>", "<h2>See also</h2>x", "<a>x</a>", '<p a="', "[1", "<sup>", "<div class='ad'>", "<div hidden></div>", "<p class=", "© "])(
    "stays fast on a page full of %s",
    (piece) => {
      const html = piece.repeat(2_000_000 / piece.length);
      const start = performance.now();
      htmlToText(html);
      htmlTitle(html);
      wholeHtmlText(html);
      expect(performance.now() - start).toBeLessThan(2_000);
    }
  );
});
