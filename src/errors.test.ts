import { assertEquals, assert } from "https://esm.sh/jsr/@std/assert@1.0.19";
import { WekError } from "./errors.ts";

Deno.test("WekError: is an Error with name and message", () => {
  const e = new WekError("boom");
  assert(e instanceof Error);
  assertEquals(e.name, "WekError");
  assertEquals(e.message, "boom");
});
