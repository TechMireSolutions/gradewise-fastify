/** Turns a web page into plain text. Every step is linear, because the page can come from anyone. */

const NAMED_ENTITIES: Record<string, string> = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", ndash: "–", mdash: "—", hellip: "…",
  lsquo: "‘", rsquo: "’", ldquo: "“", rdquo: "”", times: "×", divide: "÷", deg: "°", plusmn: "±",
};

/** Parts of a page that are never its content. */
const HIDDEN_PART = /<!--|<(script|style|svg|noscript|nav|header|footer|iframe)\b/g;

function decodeEntity(entity: string, body: string): string {
  if (!body.startsWith("#")) return NAMED_ENTITIES[body.toLowerCase()] ?? " ";
  const code = /^#x/i.test(body) ? parseInt(body.slice(2), 16) : parseInt(body.slice(1), 10);
  return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : entity;
}

function removeHiddenParts(html: string): string {
  // ASCII letters only: other letters can change length in lower case and shift the positions.
  const lower = html.replace(/[A-Z]+/g, (letters) => letters.toLowerCase());
  const unclosed = new Set<string>();
  let text = "";
  let from = 0;
  for (const match of lower.matchAll(HIDDEN_PART)) {
    if (match.index < from) continue;
    const end = match[1] ? `</${match[1]}` : "-->";
    if (unclosed.has(end)) continue;
    const closedAt = lower.indexOf(end, match.index);
    if (closedAt < 0) {
      unclosed.add(end);
      continue;
    }
    text += `${html.slice(from, match.index)} `;
    const tagEnd = match[1] ? lower.indexOf(">", closedAt) + 1 : closedAt + end.length;
    from = tagEnd || html.length;
  }
  return text + html.slice(from);
}

export function htmlToText(html: string): string {
  return removeHiddenParts(html)
    .replace(/<[^<>]+>/g, " ")
    .replace(/&(#?[a-z0-9]{1,10});/gi, decodeEntity)
    .replace(/https?:\/\/[^\s]+/g, " ")
    .replace(/\b[a-f0-9]{24,}\b/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function htmlTitle(html: string): string {
  const start = html.search(/<title\b/i);
  const end = start < 0 ? -1 : html.slice(start).search(/<\/title/i);
  return end < 0 ? "" : htmlToText(html.slice(start, start + end)).slice(0, 200);
}
