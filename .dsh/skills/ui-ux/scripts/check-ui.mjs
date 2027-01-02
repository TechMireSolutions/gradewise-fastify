// Finds likely UI problems in Gradewise frontend source. Usage: node check-ui.mjs [file or folder ...]
// Without arguments: the frontend files changed since the last commit, and new ones.
import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";

const root = join(import.meta.dirname, "..", "..", "..", "..");
const source = "grade-wise-ai-frontend-next/src";
const edge = "(?<![\\w-])";

const RULES = [
  // Not left-1/2, which centers in both directions.
  [`${edge}-?(?:(?:m[lr]|p[lr]|left|right)-(?!1/2)(?:\\d|\\[|px|auto|full)|(?:border-[lr]|rounded-(?:[lr]|[tb][lr]))(?=[\\s"'\`-]))`, "Use logical classes: ms-, me-, ps-, pe-, start-, end-, border-s, rounded-s-"],
  [`${edge}text-(?:left|right)(?![\\w-])`, "Use text-start or text-end"],
  [`${edge}(?:bg|text|border|ring|from|via|to|fill|stroke|divide)-(?:indigo|violet|purple|teal|sky|slate|gray|zinc|neutral|stone)-\\d`, "Use semantic color tokens"],
  [`${edge}(?:bg-gradient-|bg-linear-|backdrop-blur|bg-clip-text)`, "No gradients or blur"],
  [`${edge}outline-none(?![\\w-])`, "Use focus-visible:outline-hidden, or keyboard users see no focus in high contrast mode. Fine on what only code focuses"],
  [`${edge}transition-all(?![\\w-])`, "Name the properties that change"],
  [`${edge}(?:min-)?h-screen(?![\\w-])`, "Use dvh: screen height is wrong on phones"],
  [`${edge}select-none(?![\\w-])`, "Only on things that are dragged, never on text people read"],
  ["tabIndex=\\{[1-9]", "A positive tabIndex breaks the Tab order"],
  ["<(?:div|span|li|p|td|tr)\\b[^>]*\\sonClick=", "Use a button or link for what can be pressed"],
  ["(?:(?<![\\w.])|window\\.)alert\\(|window\\.confirm\\(", "Use Modal or a toast"],
  ["\\p{Extended_Pictographic}(?<![©®™↔↕✓✔✕✖])", "No emoji: use an icon from react-icons"],
].map(([pattern, advice]) => [new RegExp(pattern, "u"), advice]);

const isSource = (file) => /\.(jsx?|tsx?)$/.test(file) && !/\.test\.|[\\/]node_modules[\\/]/.test(file);

function listFiles(path) {
  if (!statSync(path).isDirectory()) return [path];
  return readdirSync(path, { recursive: true }).map((name) => join(path, name)).filter((file) => statSync(file).isFile());
}

function changedFiles() {
  const git = (...args) => execFileSync("git", args, { cwd: root, encoding: "utf8" }).split("\n").filter(Boolean);
  const names = [
    ...git("diff", "--name-only", "--diff-filter=d", "HEAD", "--", source),
    ...git("ls-files", "--others", "--exclude-standard", "--", source),
  ];
  return names.map((name) => join(root, name));
}

const args = process.argv.slice(2);
const files = (args.length ? args.flatMap((arg) => listFiles(resolve(arg))) : changedFiles()).filter(isSource);

let found = 0;
for (const file of files) {
  readFileSync(file, "utf8").split("\n").forEach((line, index) => {
    if (/^\s*(\/\/|\*|\/\*)/.test(line)) return;
    for (const [pattern, advice] of RULES) {
      const match = pattern.exec(line);
      if (!match) continue;
      found += 1;
      console.log(`${relative(process.cwd(), file)}:${index + 1}  ${match[0].trim().slice(0, 40)}  ${advice}`);
    }
  });
}
console.log(`${files.length} files read, ${found} to look at.`);
process.exitCode = found ? 1 : 0;
