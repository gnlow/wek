import { walk } from "jsr:@std/fs";
import { parseArgs } from "jsr:@std/cli/parse-args";
import {
  dirname,
  isAbsolute,
  join,
  normalize,
  relative,
} from "jsr:@std/path";

export type WekFile = {
  path: string,
  content: string,
};

export type PackOptions = {
  include?: string[],
  exclude?: string[],
  out?: string,
};

type IgnoreRule = {
  regex: RegExp,
  negated: boolean,
  dirOnly: boolean,
};

type IgnoreSet = {
  base: string,
  rules: IgnoreRule[],
};

const escapeRegex =
(s: string) =>
  s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const globBody =
(glob: string) => {
  let out = "";
  let i = 0;
  while (i < glob.length) {
    const c = glob[i];
    if (c === "*") {
      if (glob[i + 1] === "*") {
        if (glob[i + 2] === "/") {
          out += "(?:.*/)?";
          i += 3;
        } else {
          out += ".*";
          i += 2;
        }
      } else {
        out += "[^/]*";
        i += 1;
      }
    } else if (c === "?") {
      out += "[^/]";
      i += 1;
    } else if (c === "{") {
      const end = glob.indexOf("}", i);
      if (end === -1) {
        out += "\\{";
        i += 1;
      } else {
        const parts = glob.slice(i + 1, end).split(",").map(escapeRegex);
        out += "(?:" + parts.join("|") + ")";
        i = end + 1;
      }
    } else if (c === "[") {
      const end = glob.indexOf("]", i);
      if (end === -1) {
        out += "\\[";
        i += 1;
      } else {
        const inner = glob.slice(i + 1, end).replace(/^!/, "^");
        out += "[" + inner + "]";
        i = end + 1;
      }
    } else {
      out += escapeRegex(c);
      i += 1;
    }
  }
  return out;
};

export const globToRegExp =
(glob: string) =>
  new RegExp("^" + globBody(glob) + "$");

const toGlobRe =
(pattern: string) =>
  globToRegExp(pattern.includes("/") ? pattern : "**/" + pattern);

const compileIgnoreLine =
(line: string): IgnoreRule | null => {
  const trimmed = line.replace(/\s+$/, "");
  if (!trimmed || trimmed.startsWith("#")) return null;
  const negated = trimmed.startsWith("!");
  const body0 = negated ? trimmed.slice(1) : trimmed;
  const dirOnly = body0.endsWith("/");
  let body = dirOnly ? body0.slice(0, -1) : body0;
  const anchored = body.includes("/");
  if (body.startsWith("/")) body = body.slice(1);
  const core = globBody(body);
  const pattern = anchored ? core : "(?:.*/)?" + core;
  return {
    regex: new RegExp("^" + pattern + "(?:/.*)?$"),
    negated,
    dirOnly,
  };
};

export const parseGitignore =
(text: string) =>
  text
    .split("\n")
    .map(compileIgnoreLine)
    .filter((r): r is IgnoreRule => r !== null);

const depth =
(base: string) =>
  base === "" ? 0 : base.split("/").length;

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

const isIgnored =
(sets: IgnoreSet[], rel: string) =>
  sets.reduce((ignored: boolean, set) => {
    const inside = !set.base || rel === set.base || rel.startsWith(set.base + "/");
    if (!inside) return ignored;
    const sub = set.base ? rel.slice(set.base.length + 1) : rel;
    return set.rules.reduce(
      (acc, rule) => (rule.regex.test(sub) ? !rule.negated : acc),
      ignored,
    );
  }, false);

const passesGlob =
(rel: string, include: RegExp[], exclude: RegExp[]) =>
  (include.length === 0 || include.some((r) => r.test(rel))) &&
  !exclude.some((r) => r.test(rel));

const langMap: Record<string, string> = {
  ts: "ts",
  tsx: "tsx",
  js: "js",
  jsx: "jsx",
  mjs: "js",
  cjs: "js",
  json: "json",
  jsonc: "json",
  md: "md",
  markdown: "md",
  css: "css",
  scss: "scss",
  html: "html",
  htm: "html",
  yml: "yml",
  yaml: "yaml",
  toml: "toml",
  py: "py",
  rs: "rs",
  go: "go",
  sh: "sh",
  bash: "bash",
  txt: "txt",
  xml: "xml",
  sql: "sql",
  c: "c",
  h: "h",
  cpp: "cpp",
  hpp: "hpp",
  java: "java",
  rb: "rb",
  php: "php",
  vue: "vue",
  svelte: "svelte",
};

const langOf =
(path: string) => {
  const i = path.lastIndexOf(".");
  const ext = i === -1 ? "" : path.slice(i + 1).toLowerCase();
  return langMap[ext] ?? "";
};

const fenceFor =
(content: string) => {
  const longest = (content.match(/`+/g) ?? []).reduce(
    (m, r) => Math.max(m, r.length),
    0,
  );
  return "`".repeat(Math.max(3, longest + 1));
};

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
      const body = text.replaceAll("\r\n", "\n");
      const fence = fenceFor(body);
      const lang = langOf(rel);
      const tail = body.endsWith("\n") ? body : body + "\n";
      return `**${rel}**\n${fence}${lang}\n${tail}${fence}`;
    }),
  );
  const doc = blocks.filter((b): b is string => b !== null).join("\n\n");
  return "`wek start`\n" + doc + "\n`wek end`\n";
};

export const unpack =
(doc: string) => {
  const lines = doc.split("\n");
  const files: WekFile[] = [];
  let i = 0;
  while (i < lines.length) {
    const m = lines[i].match(/^\s*\*\*(.+?)\*\*\s*$/);
    if (!m) {
      i += 1;
      continue;
    }
    const path = m[1].trim();
    i += 1;
    const fm = (lines[i] ?? "").match(/^(`{3,})(.*)$/);
    if (!fm) continue;
    const fence = fm[1];
    i += 1;
    const buf: string[] = [];
    while (i < lines.length && lines[i].trim() !== fence) {
      buf.push(lines[i]);
      i += 1;
    }
    i += 1;
    const raw = buf.join("\n");
    files.push({ path, content: raw === "" ? "" : raw + "\n" });
  }
  return files;
};

export const writeFiles =
async (outDir: string, files: WekFile[], force: boolean) => {
  for (const file of files) {
    const full = normalize(join(outDir, file.path));
    const rel = relative(outDir, full);
    if (rel.startsWith("..") || isAbsolute(rel)) {
      throw new Error(`unsafe path: ${file.path}`);
    }
    if (!force) {
      try {
        await Deno.lstat(full);
        throw new Error(`exists (use --force): ${full}`);
      } catch (e) {
        if (!(e instanceof Deno.errors.NotFound)) throw e;
      }
    }
    await Deno.mkdir(dirname(full), { recursive: true });
    await Deno.writeTextFile(full, file.content);
  }
};

const asArray =
(v: string | boolean | (string | boolean)[] | undefined) =>
  v === undefined ? [] : Array.isArray(v) ? v.map(String) : [String(v)];

const helpText = `wek — bidirectional markdown packer

usage:
  wek pack [dir] [--include <glob>]... [--exclude <glob>]... [--out <file>]
  wek unpack [file] [--out <dir>] [--force]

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
    await writeFiles(dir, files, Boolean(flags.force));
    console.error(`unweked ${files.length} file(s) → ${dir}`);
    return;
  }
  console.error(`unknown command: ${cmd}`);
  Deno.exit(1);
};

if (import.meta.main) await main();
