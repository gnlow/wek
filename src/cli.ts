import { WekError } from "./errors.ts";

export type ActionKind = "help" | "pack" | "unpack";

export type Action = { kind: ActionKind };

export type Tty = { stdin: boolean, stdout: boolean };

/**
 * Decide the action from an explicit subcommand or, when none is given,
 * from whether stdin/stdout are attached to a terminal.
 */
export const resolveCommand = (
  cmd: string | undefined,
  opts: { help: boolean },
  tty: Tty,
): Action => {
  if (opts.help) return { kind: "help" };
  if (cmd === "help") return { kind: "help" };
  if (cmd === "pack") return { kind: "pack" };
  if (cmd === "unpack") return { kind: "unpack" };
  if (cmd !== undefined) {
    throw new WekError(`unknown command: ${cmd}`);
  }
  if (tty.stdin && tty.stdout) return { kind: "help" };
  if (tty.stdin && !tty.stdout) return { kind: "pack" };
  if (!tty.stdin && tty.stdout) return { kind: "unpack" };
  throw new WekError(
    "ambiguous: both stdin and stdout are redirected; pass `pack` or `unpack` explicitly",
  );
};
