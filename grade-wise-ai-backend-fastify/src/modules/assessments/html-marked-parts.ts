/**
 * Leaves out the parts of a web page that say themselves that they are not its content: menus, cookie
 * notices, adverts and hidden boxes. One pass over the page, because it can come from anyone.
 */

/** These elements never have an end. */
const VOID_TAG = /^(?:area|base|br|col|embed|hr|img|input|link|meta|source|track|wbr)$/;
/** Whole pages often name what they can show, such as `<body class="has-cookie-banner">`. */
const WHOLE_PAGE = /^(?:html|body|main|article)$/;
/** Only boxes are judged by their class: a heading called "menu" may be content. */
const BOX_TAG = /^(?:div|section|ul|ol|dl|table|p|span)$/;

const HIDDEN = /\s(?:hidden(?=[\s>=/])|aria-hidden\s*=\s*["']?true|role\s*=\s*["']?(?:navigation|banner|contentinfo|search|complementary|dialog|alertdialog|menu|menubar|toolbar)\b)|display\s*:\s*none/i;
const CLASS = /\sclass\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i;
const NOT_CONTENT = new RegExp(
  // "has-ads" says something about a box full of content.
  `^(?!(?:has|is|no|not|with|without|show|hide)[-_])(?:${[
    String.raw`(?:[\w-]+[-_])?(?:cookies?|consent|gdpr|newsletter|advert(?:s|isement|ising)?|ads?|sponsored|promo|breadcrumbs?|navbox|navbar|nav|navigation|sidebar|popup|modal|topnav|sidenav|toc|editsection)(?:[-_][\w-]+)?`,
    String.raw`(?:social|share|sharing|related)(?:[-_](?:links?|icons?|buttons?|posts?|articles?|stories|media|bar|content|widget))?`,
    String.raw`(?:site|page|main|top|mobile)[-_]?(?:menu|footer|header)`,
  ].join("|")})$`,
  "i"
);

function isMarked(name: string, tag: string): boolean {
  if (WHOLE_PAGE.test(name)) return false;
  if (HIDDEN.test(tag)) return true;
  if (!BOX_TAG.test(name)) return false;
  const match = CLASS.exec(tag);
  const classes = match?.[1] ?? match?.[2] ?? match?.[3] ?? "";
  return classes.split(/\s+/).some((word) => word.length < 60 && NOT_CONTENT.test(word));
}

/** Attributes further on than this are not looked at. */
const MAX_TAG = 1_000;

export function removeMarkedParts(html: string): string {
  /** The elements that are open now, by name. */
  const open = new Map<string, Array<{ at: number; marked: boolean }>>();
  const hidden: Array<[from: number, to: number]> = [];
  for (const match of html.matchAll(/<(\/?)([a-z][a-z0-9]*)/gi)) {
    const name = (match[2] ?? "").toLowerCase();
    if (VOID_TAG.test(name)) continue;
    const stack = open.get(name) ?? [];
    open.set(name, stack);
    if (!match[1]) {
      const part = html.slice(match.index, match.index + MAX_TAG);
      const end = part.indexOf(">");
      stack.push({ at: match.index, marked: isMarked(name, end < 0 ? part : part.slice(0, end + 1)) });
      continue;
    }
    // An element that never ends is not hidden: it would take the rest of the page with it.
    const start = stack.pop();
    if (start?.marked) hidden.push([start.at, match.index]);
  }

  hidden.sort(([a], [b]) => a - b);
  let text = "";
  let from = 0;
  for (const [start, end] of hidden) {
    if (start < from) continue;
    text += `${html.slice(from, start)} `;
    from = end;
  }
  return text + html.slice(from);
}
