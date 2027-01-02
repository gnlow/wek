import { assertEquals, assertThrows } from "https://esm.sh/jsr/@std/assert@1.0.19";
import { applyPatch, parseFileContent } from "./patch.ts";
import { WekError } from "./errors.ts";

const patch =
(...pairs: [string, string][]) =>
  pairs
    .map(([s, r]) => `<<<<<<< SEARCH\n${s}\n=======\n${r}\n>>>>>>> REPLACE\n`)
    .join("\n");

Deno.test("parseFileContent: whole mode without markers", () => {
  assertEquals(parseFileContent("hello\n"), { mode: "whole", content: "hello\n" });
});

Deno.test("parseFileContent: empty content is whole mode", () => {
  assertEquals(parseFileContent(""), { mode: "whole", content: "" });
});

Deno.test("parseFileContent: single patch block", () => {
  assertEquals(parseFileContent(patch(["a", "b"])), {
    mode: "patch",
    blocks: [{ search: "a", replace: "b" }],
  });
});

Deno.test("parseFileContent: multiple patch blocks", () => {
  const r = parseFileContent(patch(["a", "b"], ["c", "d"]));
  assertEquals(r.mode, "patch");
  if (r.mode === "patch") {
    assertEquals(r.blocks, [
      { search: "a", replace: "b" },
      { search: "c", replace: "d" },
    ]);
  }
});

Deno.test("parseFileContent: rejects stray content outside blocks", () => {
  assertThrows(() => parseFileContent("stray\n" + patch(["a", "b"])), WekError);
});

Deno.test("parseFileContent: rejects unterminated SEARCH", () => {
  assertThrows(() => parseFileContent("<<<<<<< SEARCH\na\n"), WekError);
});

Deno.test("parseFileContent: rejects unterminated REPLACE", () => {
  assertThrows(
    () => parseFileContent("<<<<<<< SEARCH\na\n=======\nb\n"),
    WekError,
  );
});

Deno.test("parseFileContent: rejects 8 '<' SEARCH marker", () => {
  assertThrows(
    () => parseFileContent("<<<<<<<< SEARCH\na\n=======\nb\n>>>>>>> REPLACE\n"),
    WekError,
  );
});

Deno.test("parseFileContent: rejects 6 '<' SEARCH marker", () => {
  assertThrows(
    () => parseFileContent("<<<<<< SEARCH\na\n=======\nb\n>>>>>>> REPLACE\n"),
    WekError,
  );
});

Deno.test("parseFileContent: rejects SEARCH marker without space", () => {
  assertThrows(
    () => parseFileContent("<<<<<<<SEARCH\na\n=======\nb\n>>>>>>> REPLACE\n"),
    WekError,
  );
});

Deno.test("parseFileContent: rejects bare '<' run marker", () => {
  assertThrows(
    () => parseFileContent("<<<<<<<\na\n=======\nb\n>>>>>>> REPLACE\n"),
    WekError,
  );
});

Deno.test("parseFileContent: rejects malformed separator", () => {
  assertThrows(
    () => parseFileContent("<<<<<<< SEARCH\na\n========\nb\n>>>>>>> REPLACE\n"),
    WekError,
  );
});

Deno.test("parseFileContent: rejects 6 '=' separator", () => {
  assertThrows(
    () => parseFileContent("<<<<<<< SEARCH\na\n======\nb\n>>>>>>> REPLACE\n"),
    WekError,
  );
});

Deno.test("parseFileContent: rejects malformed REPLACE marker", () => {
  assertThrows(
    () => parseFileContent("<<<<<<< SEARCH\na\n=======\nb\n>>>>>>>> REPLACE\n"),
    WekError,
  );
});

Deno.test("parseFileContent: rejects REPLACE without space", () => {
  assertThrows(
    () => parseFileContent("<<<<<<< SEARCH\na\n=======\nb\n>>>>>>>REPLACE\n"),
    WekError,
  );
});

Deno.test("parseFileContent: '=' run inside replace content is allowed", () => {
  const r = parseFileContent(
    "<<<<<<< SEARCH\na\n=======\n====\nb\n>>>>>>> REPLACE\n",
  );
  assertEquals(r.mode, "patch");
  if (r.mode === "patch") {
    assertEquals(r.blocks, [{ search: "a", replace: "====\nb" }]);
  }
});

Deno.test("parseFileContent: '<' line that is not marker-like stays whole", () => {
  assertEquals(parseFileContent("<<< note\nfoo\n"), {
    mode: "whole",
    content: "<<< note\nfoo\n",
  });
});

Deno.test("applyPatch: single replacement", () => {
  assertEquals(
    applyPatch("foo bar baz\n", [{ search: "bar", replace: "QUX" }]),
    "foo QUX baz\n",
  );
});

Deno.test("applyPatch: dollar signs stay literal", () => {
  assertEquals(applyPatch("a\n", [{ search: "a", replace: "$&$1" }]), "$&$1\n");
});

Deno.test("applyPatch: zero match throws", () => {
  assertThrows(() => applyPatch("abc", [{ search: "z", replace: "y" }]), WekError);
});

Deno.test("applyPatch: multiple matches throws", () => {
  assertThrows(() => applyPatch("x x", [{ search: "x", replace: "y" }]), WekError);
});

Deno.test("applyPatch: blocks apply sequentially", () => {
  assertEquals(
    applyPatch("a b\n", [
      { search: "a", replace: "A" },
      { search: "b", replace: "B" },
    ]),
    "A B\n",
  );
});
