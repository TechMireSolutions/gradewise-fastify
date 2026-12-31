const LOCALES: Record<string, string> = { ur: "ur-PK", ar: "ar-EG", fa: "fa-IR", en: "en-GB" };
/** Always the Gregorian calendar, with digits the caller turns into those of the language. */
const getLocale = (language = "en") => `${LOCALES[language.toLowerCase()] ?? LOCALES["en"]}-u-ca-gregory-nu-latn`;

/** "2026-12-31" as "31 December 2026". Any other text stays as it is. */
export function formatPaperDate(value: string, language?: string): string {
  const date = new Date(`${value}T00:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || Number.isNaN(date.getTime())) return value;
  const parts = new Intl.DateTimeFormat(getLocale(language), {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).formatToParts(date);
  // Locales add commas and an era, which a paper does not need.
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
  return `${get("day")} ${get("month")} ${get("year")}`;
}

/** "14:30" as "2:30 PM". Persian papers keep the 24 hour clock, as is usual. */
export function formatPaperTime(value: string, language = "en"): string {
  const match = /^(\d{2}):(\d{2})$/.exec(value);
  if (!match || language.toLowerCase() === "fa") return value;
  const hour = Number(match[1]);
  const isArabic = language.toLowerCase() === "ar";
  const half = hour < 12 ? (isArabic ? "صباحًا" : "AM") : isArabic ? "مساءً" : "PM";
  return `${hour % 12 || 12}:${match[2]} ${half}`;
}
