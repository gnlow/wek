import { assertEquals } from "https://esm.sh/jsr/@std/assert@1.0.19";
import { fenceFor, langOf, renderFile, unpack } from "./markdown.ts";

Deno.test("langOf: known extensions", () => {
  assertEquals(langOf("a.ts"), "ts");
  assertEquals(langOf("a.md"), "md");
  assertEquals(langOf("noext"), "");
  assertEquals(langOf("a.unknown"), "");
});

Deno.test("fenceFor: at least three backticks", () => {
  assertEquals(fenceFor("plain"), "```");
});

Deno.test("fenceFor: longer than any run in content", () => {
  assertEquals(fenceFor("```"), "````");
  assertEquals(fenceFor("a ``` b"), "````");
});

Deno.test("renderFile: path header, fence and lang", () => {
  assertEquals(
    renderFile("a.ts", "const x = 1;\n"),
    "**a.ts**\n```ts\nconst x = 1;\n```",
  );
});

Deno.test("renderFile: appends trailing newline", () => {
  assertEquals(renderFile("a.txt", "hi"), "**a.txt**\n```txt\nhi\n```");
});

Deno.test("unpack: parses multiple blocks", () => {
  const doc = "**a.ts**\n```ts\nx\n```\n\n**sub/b.md**\n```md\n# hi\n```\n";
  assertEquals(unpack(doc), [
    { path: "a.ts", content: "x\n" },
    { path: "sub/b.md", content: "# hi\n" },
  ]);
});

Deno.test("unpack: empty body yields empty content", () => {
  const doc = "**a.txt**\n```txt\n```\n";
  assertEquals(unpack(doc), [{ path: "a.txt", content: "" }]);
});
