import { walk } from "https://esm.sh/jsr/@std/fs@1.0.24";
import { join, normalize, relative } from "https://esm.sh/jsr/@std/path@1.1.6";
import { toGlobRe } from "./glob.ts";
import { isIgnored, parseGitignore } from "./gitignore.ts";
import type { IgnoreSet } from "./gitignore.ts";
import { renderFile } from "./markdown.ts";

export type PackOptions = {
  include?: string[],
  exclude?: string[],
  out?: string,
};

export const readText =
async (path: string) => {
  const bytes = await Deno.readFile(path);
  const n = Math.min(bytes.length, 8000);
  for (let i = 0; i < n; i++) {
    if (bytes[i] === 0) return null;
  }
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return null;
  }
};

const depth =
(base: string) =>
  base === "" ? 0 : base.split("/").length;

const loadGitignores =
async (root: string, relPaths: string[]) => {
  const giPaths = relPaths.filter(
    (p) => p === ".gitignore" || p.endsWith("/.gitignore"),
  );
  const sets = await Promise.all(
    giPaths.map(async (p) => {
      const text = await readText(join(root, p));
      if (text === null) return null;
      const base = p === ".gitignore" ? "" : p.slice(0, -"/.gitignore".length);
      return { base, rules: parseGitignore(text) };
    }),
  );
  return sets
    .filter((s): s is IgnoreSet => s !== null)
    .sort((a, b) => depth(a.base) - depth(b.base));
};

const passesGlob =
(rel: string, include: RegExp[], exclude: RegExp[]) =>
  (include.length === 0 || include.some((r) => r.test(rel))) &&
  !exclude.some((r) => r.test(rel));

export const pack =
async (root: string, opts: PackOptions) => {
  const skip = new Set<string>();
  if (opts.out) {
    const rel = relative(root, normalize(opts.out)).replaceAll("\\", "/");
    if (!rel.startsWith("..")) skip.add(rel);
  }
  const relPaths: string[] = [];
  for await (const entry of walk(root, { includeDirs: false, followSymlinks: false })) {
    if (!entry.isFile) continue;
    const rel = relative(root, entry.path).replaceAll("\\", "/");
    if (rel.split("/").includes(".git")) continue;
    if (skip.has(rel)) continue;
    relPaths.push(rel);
  }
  const sets = await loadGitignores(root, relPaths);
  const include = (opts.include ?? []).map(toGlobRe);
  const exclude = (opts.exclude ?? []).map(toGlobRe);
  const keep = relPaths
    .filter((rel) => passesGlob(rel, include, exclude))
    .filter((rel) => !isIgnored(sets, rel))
    .toSorted();
  const blocks = await Promise.all(
    keep.map(async (rel) => {
      const text = await readText(join(root, rel));
      if (text === null) return null;
      return renderFile(rel, text);
    }),
  );
  const doc = blocks.filter((b): b is string => b !== null).join("\n\n");
  return "`wek start`\n" + doc + "\n`wek end`\n";
};
