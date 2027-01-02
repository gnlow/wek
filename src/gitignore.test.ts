import { assertEquals } from "https://esm.sh/jsr/@std/assert@1.0.19";
import { isIgnored, parseGitignore } from "./gitignore.ts";
import type { IgnoreSet } from "./gitignore.ts";

const set = (base: string, text: string): IgnoreSet => ({
  base,
  rules: parseGitignore(text),
});

Deno.test("parseGitignore: skips blanks and comments", () => {
  assertEquals(parseGitignore("\n# comment\n"), []);
});

Deno.test("gitignore: plain filename matches anywhere", () => {
  const sets = [set("", "*.log\n")];
  assertEquals(isIgnored(sets, "a.log"), true);
  assertEquals(isIgnored(sets, "dir/a.log"), true);
  assertEquals(isIgnored(sets, "a.txt"), false);
});

Deno.test("gitignore: directory pattern", () => {
  const sets = [set("", "node_modules/\n")];
  assertEquals(isIgnored(sets, "node_modules"), true);
  assertEquals(isIgnored(sets, "node_modules/x"), true);
  assertEquals(isIgnored(sets, "src/node_modules/x"), true);
});

Deno.test("gitignore: negation re-includes", () => {
  const sets = [set("", "*.log\n!keep.log\n")];
  assertEquals(isIgnored(sets, "a.log"), true);
  assertEquals(isIgnored(sets, "keep.log"), false);
});

Deno.test("gitignore: anchored pattern", () => {
  const sets = [set("", "/build\n")];
  assertEquals(isIgnored(sets, "build/x"), true);
  assertEquals(isIgnored(sets, "src/build/x"), false);
});
