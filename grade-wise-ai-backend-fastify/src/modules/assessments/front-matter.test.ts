import { describe, expect, it } from "vitest";
import { cleanPages } from "./content-cleaning.js";
import { isContentsHeading } from "./front-matter.js";

const TOPICS = ["امامت", "روزہ", "نماز", "سفر", "زیارت", "تلاوت", "وضو", "ہجرت", "صدقہ"];
/** Every page has its own lines: the same line on many pages would be a header. */
const lesson = (n: number) => `سبق ${n}\n${`${TOPICS[n]} کے بارے میں امام نے فرمایا کہ سمجھ بوجھ حاصل کرو، کیونکہ علم کے بغیر عمل بے فائدہ ہے۔ `.repeat(4)}`;
const book = (...front: string[]) => [...front, ...Array.from({ length: 8 }, (_, i) => lesson(i + 1))];
const kept = (pages: string[]) => cleanPages(pages).pages.flatMap((page, i) => (page ? [i + 1] : []));

const IMPRINT_UR = `مشخصات کتاب
نام کتاب: نورِ رجب
مصنف: شمشاد علی
ناشر: دار القرآن
سالِ اشاعت: ۲۰۲۶
قیمت: ۳۰۰ روپے
رابطہ: +92 300 0000000
ڈیزائن: Studio`;
const IMPRINT_EN = `First published 2019 by Example Press
Copyright © Example Press
All rights reserved. No part of this book may be copied.
ISBN 978-0-00-000000-2
Printed in Pakistan
www.example.com`;

describe("front matter", () => {
  it.each(["فہرست", "فہرست مضامین", "فهرست مطالب", "المحتويات", "فهرس الموضوعات", "Table of Contents", "## Contents:"])("knows the heading %s", (heading) => {
    expect(isContentsHeading(heading)).toBe(true);
    expect(kept(book(lesson(0), `${heading}\nامامت\nسورہ عصر\nسفر کے آداب`))).not.toContain(2);
  });

  it("does not take a sentence about a list for one", () => {
    expect(isContentsHeading("فہرست میں پندرہ سبق ہیں")).toBe(false);
  });

  it("leaves out the cover, the contents and the publisher's details", () => {
    const { pages, skippedPages } = cleanPages(book("نورِ رجب (4)\nدرجہ چہارم", "فہرست\n1 امامت\n2 سورہ عصر", IMPRINT_UR, IMPRINT_EN));
    expect(pages.slice(0, 4)).toEqual(["", "", "", ""]);
    expect(pages[4]).toContain("روزہ");
    expect(skippedPages).toBe(4);
  });

  it("goes on with contents that fill several pages", () => {
    const entries = Array.from({ length: 12 }, (_, i) => `باب ${"ابجدہوزح"[i % 8]} کا عنوان ${i * 9 + 3}`).join("\n");
    expect(kept(book(lesson(0), `فہرست\n${entries}`, entries))).toEqual([1, 4, 5, 6, 7, 8, 9, 10, 11]);
  });

  it("keeps a lesson about prices and publishers, and the short pages of slides", () => {
    const pages = [...book(), ...book()];
    pages[8] = IMPRINT_UR;
    expect(kept(pages)).toContain(9);
    expect(kept(["Cells", "All life has cells", "Cells divide", "Cells die"])).toEqual([1, 2, 3, 4]);
    expect(kept(book(`${lesson(0)}\nکتاب کی قیمت ۳۰۰ روپے ہے۔`))).toContain(1);
  });
});
