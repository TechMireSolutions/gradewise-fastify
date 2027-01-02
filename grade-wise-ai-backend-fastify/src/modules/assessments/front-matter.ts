/** Finds the pages around a book that are not about its subject: contents, publisher's details and the cover. */
import { isFullPart } from "./content-chunks.js";

const CONTENTS_HEADING = new RegExp(
  `^#*\\s*(?:${[
    "(?:table of )?contents",
    "فہرست(?: (?:مضامین|عنوانات|ابواب|کتاب|مندرجات|موضوعات))?",
    "(?:ال)?فهرست?(?: (?:المحتويات|الموضوعات|الكتاب|العناوين|مطالب|مندرجات|عناوین))?|(?:قائمة )?المحتويات|جدول المحتويات",
  ].join("|")})\\s*:?$`,
  "iu"
);
const withoutMarks = (text: string): string => text.normalize("NFKC").replace(/[\p{M}\u0640]/gu, "");

export const isContentsHeading = (line: string): boolean => line.length < 60 && CONTENTS_HEADING.test(withoutMarks(line.trim()));

/** What a publisher's page tells, each kind counted once. Vowel marks are removed before. */
const IMPRINT_DETAILS: readonly RegExp[] = [
  /\bISBN\b|ردمک|شابک/iu,
  /©|\bcopyright\b|\ball rights reserved\b|جملہ حقوق|حقوق (?:الطبع|النشر|محفوظ)|(?:کلیه|تمام) حقوق/iu,
  /\bpublish(?:ed by|er)\b|ناشر|دار النشر/iu,
  /\bprinted (?:by|in|at)\b|\bprinting press\b|طابع|مطبع|چاپ(?:خانه| اول| دوم|:)/iu,
  /\b(?:first|second|third|\d+(?:st|nd|rd|th)) (?:edition|published|printing|impression)\b|ایڈیشن|طبع (?:اول|دوم)|الطبعة/iu,
  /(?:سال|سن|تاریخ) (?:اشاعت|انتشار|طباعت)|سنة (?:النشر|الطبع)/u,
  /\bprice\b|قیمت|ہدیہ|السعر/iu,
  /\b(?:phone|tel|mobile|fax)\b|رابطہ|فون نمبر|هاتف|تلفن|\+\p{Nd}[\p{Nd} -]{8,}/iu,
  /\bwww\.|https?:|\S@\S+\.\S|ویب ?سائٹ|ای ?میل|الموقع|وب‌?سایت/iu,
  /\b(?:cover|layout|typeset|design(?:ed)?)\b.{0,20}\bby\b|ڈیزائن|کمپوزنگ|سرورق|صفحه.?آرایی|تصميم الغلاف/iu,
  /\bcopies\b|تیراژ|تعداد اشاعت|عدد النسخ/iu,
  /^(?:author|editor|translator|مصنف|مؤلف|مترجم|مرتب|زیر ?نگرانی|نام کتاب|تصحیح|المؤلف|مؤلف|ویراستار)\s*:/iu,
];
/** With this many kinds of details, a page is about the book and not about its subject. */
const MIN_DETAILS = 4;
/** With fewer, they must also be a good part of the lines. */
const MIN_FEW_DETAILS = 3;
const MIN_DETAIL_LINES = 0.3;
const MAX_IMPRINT_CHARS = 2_500;
/** Publishers put their details here, and a lesson about trade further inside is left alone. */
const PAGES_AT_START = 6;
const PAGES_AT_END = 2;

function isImprint(text: string): boolean {
  if (text.length > MAX_IMPRINT_CHARS) return false;
  const lines = withoutMarks(text).split("\n").map((line) => line.trim()).filter(Boolean);
  const details = IMPRINT_DETAILS.filter((detail) => lines.some((line) => detail.test(line))).length;
  const share = lines.filter((line) => IMPRINT_DETAILS.some((detail) => detail.test(line))).length / Math.max(1, lines.length);
  return details >= MIN_DETAILS || (details >= MIN_FEW_DETAILS && share >= MIN_DETAIL_LINES);
}

/** Lines of a table of contents start or end with a number. */
const CONTENTS_ENTRY = /^\p{Nd}{1,4}[.)\s-].{2,90}$|^.{2,90}[\s.…_-]\p{Nd}{1,4}$/u;
const MIN_ENTRIES = 0.7;

function goesOnWithContents(text: string): boolean {
  const lines = text.split("\n").filter((line) => line.trim());
  return lines.length >= 5 && lines.filter((line) => CONTENTS_ENTRY.test(line.trim())).length / lines.length >= MIN_ENTRIES;
}

/** Which pages (by their place, from 0) say nothing about the subject. `isContents` tells a page with a table of contents. */
export function findFrontMatter(pages: readonly string[], isContents: (page: string) => boolean): Set<number> {
  const found = new Set<number>();
  const filled = pages.filter((page) => page.trim());
  const isBook = filled.filter(isFullPart).length > filled.length / 2;
  pages.forEach((page, i) => {
    if (!page.trim()) return;
    const isAtEdge = i < PAGES_AT_START || i >= pages.length - PAGES_AT_END;
    if (
      isContents(page) ||
      (i > 0 && found.has(i - 1) && isContents(pages[i - 1] ?? "") && goesOnWithContents(page)) ||
      (isAtEdge && isImprint(page)) ||
      // The cover. Slides and short notes have little text on every page, so there it may be content.
      (i === 0 && isBook && !isFullPart(page))
    ) {
      found.add(i);
    }
  });
  return found;
}
