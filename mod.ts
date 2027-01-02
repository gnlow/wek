import { parseArgs } from "https://esm.sh/jsr/@std/cli@1.0.32/parse-args";
import { pack } from "./src/pack.ts";
import { unpack } from "./src/markdown.ts";
import { applyChanges } from "./src/apply.ts";
import { WekError } from "./src/errors.ts";

const asArray =
(v: string | boolean | (string | boolean)[] | undefined) =>
  v === undefined ? [] : Array.isArray(v) ? v.map(String) : [String(v)];

const helpText = `wek — bidirectional markdown packer

usage:
  wek pack [dir] [--include <glob>]... [--exclude <glob>]... [--out <file>]
  wek unpack [file] [--out <dir>] [--force]

Each file block is either whole mode (full content) or patch mode
(aider-style search/replace blocks). Mixing is refused.

examples:
  wek pack .
  wek pack src -o repo.md
  wek unpack repo.md -o restored
  cat repo.md | wek unpack -o restored
`;

const main =
async () => {
  const [cmd, ...rest] = Deno.args;
  const flags = parseArgs(rest, {
    string: ["out", "include", "exclude"],
    boolean: ["force", "help"],
    collect: ["include", "exclude"],
    alias: { h: "help", o: "out" },
  });
  if (!cmd || cmd === "help" || flags.help) {
    console.log(helpText);
    return;
  }
  const positional = flags._.map(String);
  const out = typeof flags.out === "string" ? flags.out : undefined;
  if (cmd === "pack") {
    const root = positional[0] ?? ".";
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
  if (cmd === "unpack") {
    const src = positional[0];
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
    return;
  }
  console.error(`unknown command: ${cmd}`);
  Deno.exit(1);
};

await main();
