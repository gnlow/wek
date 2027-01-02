import { parseArgs } from "https://esm.sh/jsr/@std/cli@1.0.32/parse-args";
import { pack } from "./src/pack.ts";
import { unpack } from "./src/markdown.ts";
import { applyChanges } from "./src/apply.ts";
import { WekError } from "./src/errors.ts";
import { resolveCommand } from "./src/cli.ts";
import type { Action } from "./src/cli.ts";

const asArray =
(v: string | boolean | (string | boolean)[] | undefined) =>
  v === undefined ? [] : Array.isArray(v) ? v.map(String) : [String(v)];

const helpText = `wek — bidirectional markdown packer

usage:
  wek                         show this help
  wek pack [dir] [--include <glob>]... [--exclude <glob>]... [--out <file>]
  wek unpack [file] [--out <dir>] [--force]

shorthand (no subcommand):
  wek > .wek                  stdout redirected -> pack "."
  cat .wek | wek              stdin piped       -> unpack into "."
  wek                         both terminals    -> this help
  cat .wek | wek > x          both redirected   -> refused

Each file block is either whole mode (full content) or patch mode
(aider-style search/replace blocks). Mixing is refused.

examples:
  wek > .wek
  wek pack .
  wek pack src -o .wek
  cat .wek | wek
  cat .wek | wek -f
  wek unpack .wek -o restored
`;

const main =
async () => {
  const flags = parseArgs(Deno.args, {
    string: ["out", "include", "exclude"],
    boolean: ["force", "help"],
    collect: ["include", "exclude"],
    alias: { h: "help", o: "out", f: "force" },
  });
  const positional = flags._.map(String);
  const cmd = positional[0];
  const args = positional.slice(1);
  let action: Action;
  try {
    action = resolveCommand(cmd, { help: Boolean(flags.help) }, {
      stdin: Deno.stdin.isTerminal(),
      stdout: Deno.stdout.isTerminal(),
    });
  } catch (e) {
    if (e instanceof WekError) {
      console.error(`error: ${e.message}`);
      Deno.exit(1);
    }
    throw e;
  }
  const out = typeof flags.out === "string" ? flags.out : undefined;
  if (action.kind === "help") {
    console.log(helpText);
    return;
  }
  if (action.kind === "pack") {
    const root = args[0] ?? ".";
    const doc = await pack(root, {
      include: asArray(flags.include),
      exclude: asArray(flags.exclude),
      out,
    });
    if (out) {
      await Deno.writeTextFile(out, doc);
      console.error(`weked → ${out} (${doc.length} chars)`);
    } else {
      await Deno.stdout.write(new TextEncoder().encode(doc));
    }
    return;
  }
  const src = args[0];
  const doc = src
    ? await Deno.readTextFile(src)
    : await new Response(Deno.stdin.readable).text();
  const files = unpack(doc);
  const dir = out ?? ".";
  try {
    await applyChanges(dir, files, Boolean(flags.force));
  } catch (e) {
    if (e instanceof WekError) {
      console.error(`refused: ${e.message}`);
      Deno.exit(1);
    }
    throw e;
  }
  console.error(`unweked ${files.length} file(s) → ${dir}`);
};

await main();
