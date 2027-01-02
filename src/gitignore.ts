import { globBody } from "./glob.ts";

export type IgnoreRule = {
  regex: RegExp,
  negated: boolean,
  dirOnly: boolean,
};

export type IgnoreSet = {
  base: string,
  rules: IgnoreRule[],
};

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

export const isIgnored =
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
