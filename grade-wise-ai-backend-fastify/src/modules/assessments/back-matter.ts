/** Finds lists of references and indexes, which are no material for questions. */
const NUMBERING = String.raw`(?:(?:\p{Nd}+|[IVX]+)[.)]?\s+)?`;
const HEADING = new RegExp(
  `^#*\\s*${NUMBERING}(?:${[
    "references(?: and (?:notes|further reading))?|notes and references|bibliography|works cited|literature cited|footnotes|index|subject index",
    "حوالہ جات|حوالے|کتابیات|اشاریہ",
    "(?:قائمة )?(?:المصادر|المراجع)(?: و(?:المصادر|المراجع))?|الفهرس|فهرس|هوامش",
    "(?:فهرست )?منابع(?: و مآخذ)?|مراجع|کتابنامه|کتاب‌شناسی|نمایه|پانویس",
  ].join("|")})\\s*:?$`,
  "iu"
);
/** A line of a reference list or an index: a year, "[12]", a DOI, or page numbers at the end. */
const ENTRY =
  /(?:^|\D)(?:1[5-9]|20)\d\d(?:\D|$)|(?:^|[^\p{Nd}])[۱١][۰-۹٠-٩]{3}(?:$|[^\p{Nd}])|^\[?\p{Nd}{1,3}[\].]\s|\bdoi\b|arXiv|\bISBN\b|[,،]\s*\p{Nd}{1,4}(?:[-–]\p{Nd}{1,4})?$/iu;

/** Headings above lists of links on a web page. */
const LINKS_HEADING =
  /^#+\s*(?:see also|further reading|external links|related (?:articles|pages|links)|مزید دیکھیے|بیرونی روابط|انظر أيضًا?|وصلات خارجية|روابط خارجية|جستارهای وابسته|پیوند به بیرون)\s*:?$/iu;

export const isLinksHeading = (line: string): boolean => line.length < 60 && LINKS_HEADING.test(line.trim());

/** Below this share of entries, a "References" or "Index" heading belongs to ordinary text. */
export const MIN_ENTRY_SHARE = 0.2;

export const isBackMatterHeading = (line: string): boolean => line.length < 60 && HEADING.test(line.trim());

/** How many of the lines look like entries of a reference list or an index, from 0 to 1. */
export function entryShare(lines: readonly string[]): number {
  const filled = lines.filter((line) => line.trim());
  return filled.length === 0 ? 0 : filled.filter((line) => ENTRY.test(line.trim())).length / filled.length;
}
