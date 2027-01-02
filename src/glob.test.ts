import { assertEquals } from "https://esm.sh/jsr/@std/assert@1.0.19";
import { globToRegExp, toGlobRe } from "./glob.ts";

Deno.test("globToRegExp: * stays within a segment", () => {
  const re = globToRegExp("*.ts");
  assertEquals(re.test("a.ts"), true);
  assertEquals(re.test("a/b.ts"), false);
});

Deno.test("globToRegExp: ** crosses segments", () => {
  const re = globToRegExp("**/*.ts");
  assertEquals(re.test("a.ts"), true);
  assertEquals(re.test("a/b/c.ts"), true);
  assertEquals(re.test("a/b/c.md"), false);
});

Deno.test("globToRegExp: ? matches one non-slash char", () => {
  const re = globToRegExp("a?.ts");
  assertEquals(re.test("ab.ts"), true);
  assertEquals(re.test("a/.ts"), false);
});

Deno.test("globToRegExp: {a,b} alternation", () => {
  const re = globToRegExp("*.{ts,js}");
  assertEquals(re.test("x.ts"), true);
  assertEquals(re.test("x.js"), true);
  assertEquals(re.test("x.md"), false);
});

Deno.test("toGlobRe: bare pattern matches in any dir", () => {
  const re = toGlobRe("*.md");
  assertEquals(re.test("README.md"), true);
  assertEquals(re.test("docs/a.md"), true);
});
