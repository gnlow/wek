import { dirname, isAbsolute, join, normalize, relative } from "https://esm.sh/jsr/@std/path@1.1.6";
import { WekError } from "./errors.ts";
import { applyPatch, parseFileContent } from "./patch.ts";
import type { WekFile } from "./markdown.ts";

const resolveSafe =
(outDir: string, p: string) => {
  const full = normalize(join(outDir, p));
  const rel = relative(outDir, full);
  if (rel.startsWith("..") || isAbsolute(rel)) {
    throw new WekError(`unsafe path: ${p}`);
  }
  return full;
};

const pathExists =
async (path: string) => {
  try {
    await Deno.lstat(path);
    return true;
  } catch (e) {
    if (e instanceof Deno.errors.NotFound) return false;
    throw e;
  }
};

const readTextIfExists =
async (path: string): Promise<string | null> => {
  try {
    return await Deno.readTextFile(path);
  } catch (e) {
    if (e instanceof Deno.errors.NotFound) return null;
    throw e;
  }
};

export const applyChanges =
async (outDir: string, files: WekFile[], force: boolean) => {
  const seen = new Set<string>();
  const plans: { full: string, content: string }[] = [];
  for (const file of files) {
    if (seen.has(file.path)) {
      throw new WekError(`duplicate path: ${file.path}`);
    }
    seen.add(file.path);
    const full = resolveSafe(outDir, file.path);
    const parsed = parseFileContent(file.content);
    let content: string;
    if (parsed.mode === "whole") {
      if (!force && await pathExists(full)) {
        throw new WekError(`exists (use --force): ${full}`);
      }
      content = parsed.content;
    } else {
      const raw = await readTextIfExists(full);
      if (raw === null) {
        throw new WekError(`cannot patch missing file: ${file.path}`);
      }
      content = applyPatch(raw.replaceAll("\r\n", "\n"), parsed.blocks);
    }
    plans.push({ full, content });
  }
  for (const plan of plans) {
    await Deno.mkdir(dirname(plan.full), { recursive: true });
    await Deno.writeTextFile(plan.full, plan.content);
  }
};
