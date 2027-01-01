/** Turns failed request validation into sentences a person can act on. */

interface Issue {
  instancePath: string;
  message?: string;
  params?: Record<string, unknown>;
}

const ITEM_NAMES: Record<string, string> = { questionBlocks: "Question block", passages: "Passage", externalLinks: "Link" };
const MAX_ISSUES = 3;

const toWords = (key: string) => {
  const words = key.replace(/([a-z\d])([A-Z])/g, "$1 $2").replaceAll("_", " ").toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
};

/** Zod's own wording, such as "Too big: expected number to be <=50", in plain words. */
function explain({ message = "", params = {} }: Issue): { text: string; isOwnSentence: boolean } {
  const isLength = params["origin"] === "string" || params["origin"] === "array";
  const unit = params["origin"] === "string" ? " characters" : isLength ? " items" : "";
  const verb = isLength ? "must have" : "must be";
  if (message.startsWith("Too big")) return { text: `${verb} at most ${params["maximum"]}${unit}`, isOwnSentence: false };
  if (message.startsWith("Too small")) {
    const isEmpty = isLength && params["minimum"] === 1;
    return { text: isEmpty ? "cannot be empty" : `${verb} at least ${params["minimum"]}${unit}`, isOwnSentence: false };
  }
  if (message.startsWith("Invalid")) return { text: "is missing or not valid", isOwnSentence: false };
  return { text: message, isOwnSentence: true };
}

/** "/questionBlocks/1/questionCount" becomes "Question block 2, question count". */
function describePlace(path: string): { item: string; field: string } {
  const parts = path.split("/").filter(Boolean);
  const isInList = parts.length > 1 && /^\d+$/.test(parts[1] ?? "");
  const item = isInList ? `${ITEM_NAMES[parts[0] ?? ""] ?? toWords(parts[0] ?? "")} ${Number(parts[1]) + 1}` : "";
  const last = parts.at(-1);
  return { item, field: last && !/^\d+$/.test(last) ? toWords(last) : "" };
}

/** Null when the error is not a validation error with details. */
export function toValidationMessage(error: unknown): string | null {
  const issues = (error as { validation?: Issue[] } | null)?.validation;
  if (!Array.isArray(issues) || issues.length === 0) return null;

  const firstByPlace = new Map<string, Issue>();
  for (const issue of issues) {
    const path = issue.instancePath ?? "";
    if (!firstByPlace.has(path)) firstByPlace.set(path, issue);
  }
  const sentences = [...firstByPlace.entries()].slice(0, MAX_ISSUES).map(([path, issue]) => {
    const { item, field } = describePlace(path);
    const { text, isOwnSentence } = explain(issue);
    if (isOwnSentence) return `${item ? `${item}: ` : ""}${text}`;
    const name = [item, item ? field.toLowerCase() : field].filter(Boolean).join(", ");
    return `${name || "The request"} ${text}`;
  });
  return `${sentences.join(". ").replace(/\.$/, "")}.`;
}
