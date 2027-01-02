import { assertEquals, assertThrows } from "https://esm.sh/jsr/@std/assert@1.0.19";
import { resolveCommand } from "./cli.ts";
import { WekError } from "./errors.ts";

const ttyBoth = { stdin: true, stdout: true };
const pipedStdin = { stdin: false, stdout: true };
const pipedStdout = { stdin: true, stdout: false };
const pipedBoth = { stdin: false, stdout: false };

Deno.test("resolveCommand: help flag wins over everything", () => {
  assertEquals(resolveCommand("pack", { help: true }, pipedBoth), { kind: "help" });
});

Deno.test("resolveCommand: help command", () => {
  assertEquals(resolveCommand("help", { help: false }, pipedStdin), { kind: "help" });
});

Deno.test("resolveCommand: explicit pack", () => {
  assertEquals(resolveCommand("pack", { help: false }, pipedStdin), { kind: "pack" });
});

Deno.test("resolveCommand: explicit unpack", () => {
  assertEquals(resolveCommand("unpack", { help: false }, pipedStdout), { kind: "unpack" });
});

Deno.test("resolveCommand: explicit cmd wins over tty", () => {
  assertEquals(resolveCommand("pack", { help: false }, ttyBoth), { kind: "pack" });
  assertEquals(resolveCommand("unpack", { help: false }, ttyBoth), { kind: "unpack" });
});

Deno.test("resolveCommand: unknown command throws", () => {
  assertThrows(() => resolveCommand("frob", { help: false }, ttyBoth), WekError);
});

Deno.test("resolveCommand: no cmd, both tty -> help", () => {
  assertEquals(resolveCommand(undefined, { help: false }, ttyBoth), { kind: "help" });
});

Deno.test("resolveCommand: no cmd, stdout redirected -> pack", () => {
  assertEquals(resolveCommand(undefined, { help: false }, pipedStdout), { kind: "pack" });
});

Deno.test("resolveCommand: no cmd, stdin piped -> unpack", () => {
  assertEquals(resolveCommand(undefined, { help: false }, pipedStdin), { kind: "unpack" });
});

Deno.test("resolveCommand: no cmd, both redirected -> refuse", () => {
  assertThrows(() => resolveCommand(undefined, { help: false }, pipedBoth), WekError);
});
