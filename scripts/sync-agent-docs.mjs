// Copies .claude/rules and .claude/skills to the folders Antigravity, Cursor and DeepSeek (dsh) read.
// Real copies, not symlinks, because Windows checkouts turn symlinks into text files.
import { cpSync, readdirSync, rmSync } from "node:fs";
import { join } from "node:path";

const root = join(import.meta.dirname, "..");
const source = join(root, ".claude");

// Cursor only recognizes project rules with the .mdc extension.
for (const [folder, extension] of [[".agent", ".md"], [".cursor", ".mdc"], [".dsh", ".md"]]) {
  const target = join(root, folder);
  for (const kind of ["rules", "skills"]) rmSync(join(target, kind), { recursive: true, force: true });
  cpSync(join(source, "skills"), join(target, "skills"), { recursive: true });
  for (const file of readdirSync(join(source, "rules"))) {
    cpSync(join(source, "rules", file), join(target, "rules", file.replace(/\.md$/, extension)));
  }
}
console.log("Updated .agent, .cursor and .dsh from .claude");
