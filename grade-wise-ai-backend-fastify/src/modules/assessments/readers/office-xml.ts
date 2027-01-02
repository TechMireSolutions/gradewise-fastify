/** Opens Office files (Word, PowerPoint, Excel since 2007): zip files with XML inside. */
import { strFromU8, unzipSync } from "fflate";
import { AppError } from "../../../utils/errors.js";
import { decodeEntity } from "../html-text.js";

/** A small file can unpack to gigabytes. A thick book of text has about 10 MB. */
const MAX_UNPACKED = 40 * 1024 * 1024;

const unreadable = (): AppError => new AppError("FILE_UNREADABLE", "The file is damaged or protected with a password.", 422);

/** The XML parts of the file whose names match, by name. */
export function openOfficeFile(buffer: Buffer, wanted: RegExp): Map<string, string> {
  let size = 0;
  try {
    const files = unzipSync(new Uint8Array(buffer), {
      filter: ({ name, originalSize }) => {
        if (!wanted.test(name)) return false;
        size += originalSize;
        if (size > MAX_UNPACKED) throw new AppError("URL_TOO_LARGE", "The file is too large when unpacked.", 422);
        return true;
      },
    });
    return new Map(Object.entries(files).map(([name, data]) => [name, strFromU8(data)]));
  } catch (err) {
    throw err instanceof AppError ? err : unreadable();
  }
}

export function requirePart(parts: ReadonlyMap<string, string>, name: string): string {
  const part = parts.get(name);
  if (part === undefined) throw unreadable();
  return part;
}

export interface XmlEvents {
  /** `tag` is the whole tag with its attributes. An element without content is opened and closed. */
  open?: (name: string, tag: string) => void;
  close?: (name: string) => void;
  text?: (text: string) => void;
}

/** Walks through XML once, in order. A pattern for whole tags would take forever on a broken file. */
export function walkXml(xml: string, { open, close, text }: XmlEvents): void {
  let from = 0;
  while (from < xml.length) {
    const start = xml.indexOf("<", from);
    const content = xml.slice(from, start < 0 ? undefined : start);
    if (content) text?.(content.replace(/&(#?[a-z0-9]{1,10});/gi, decodeEntity));
    const end = start < 0 ? -1 : xml.indexOf(">", start);
    if (end < 0) return;
    from = end + 1;
    const tag = xml.slice(start, from);
    const name = /^<\/?([a-z][\w:.-]*)/i.exec(tag)?.[1];
    if (!name) continue;
    if (tag[1] === "/") close?.(name);
    else {
      open?.(name, tag);
      if (tag.endsWith("/>")) close?.(name);
    }
  }
}

export const attribute = (tag: string, name: string): string | undefined =>
  new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`).exec(tag)?.slice(1).find((value) => value !== undefined);

/** Where the links of a part lead, by their id. Names are inside `folder`. */
export function readTargets(rels: string | undefined, folder: string): Map<string, string> {
  const targets = new Map<string, string>();
  walkXml(rels ?? "", {
    open: (name, tag) => {
      const id = attribute(tag, "Id");
      const target = attribute(tag, "Target");
      if (name === "Relationship" && id && target) targets.set(id, target.startsWith("/") ? target.slice(1) : `${folder}/${target}`);
    },
  });
  return targets;
}
