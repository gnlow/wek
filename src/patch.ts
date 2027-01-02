import { WekError } from "./errors.ts";

export type SearchReplaceBlock = {
  search: string,
  replace: string,
};

export type FileContent =
  | { mode: "whole", content: string }
  | { mode: "patch", blocks: SearchReplaceBlock[] };

const SEARCH_MARK = "<<<<<<< SEARCH";
const SEP_MARK = "=======";
const REPLACE_MARK = ">>>>>>> REPLACE";

const nearSearch = (t: string) =>
  /^<{3,}\s*SEARCH/i.test(t) || /^<{3,}$/.test(t);

const nearSep = (t: string) =>
  /^={2,}$/.test(t);

const nearReplace = (t: string) =>
  /^>{3,}\s*REPLACE/i.test(t) || /^>{3,}$/.test(t);

const indent =
(s: string) =>
  s.split("\n").map((l) => "  " + l).join("\n");

export const parseFileContent =
(content: string): FileContent => {
  const lines = content.split("\n");
  const blocks: SearchReplaceBlock[] = [];
  const outside: string[] = [];
  let sawBlock = false;
  let i = 0;
  while (i < lines.length) {
    const t = lines[i].trim();
    if (t === SEARCH_MARK) {
      sawBlock = true;
      i += 1;
      const searchLines: string[] = [];
      let closedSep = false;
      while (i < lines.length) {
        const st = lines[i].trim();
        if (st === SEP_MARK) {
          closedSep = true;
          i += 1;
          break;
        }
        if (nearSep(st)) {
          throw new WekError(
            `malformed separator (expected exactly "${SEP_MARK}"): ${st}`,
          );
        }
        searchLines.push(lines[i]);
        i += 1;
      }
      if (!closedSep) {
        throw new WekError(`unterminated SEARCH block (missing ${SEP_MARK})`);
      }
      const replaceLines: string[] = [];
      let closedReplace = false;
      while (i < lines.length) {
        const rt = lines[i].trim();
        if (rt === REPLACE_MARK) {
          closedReplace = true;
          i += 1;
          break;
        }
        if (nearReplace(rt)) {
          throw new WekError(
            `malformed REPLACE marker (expected exactly "${REPLACE_MARK}"): ${rt}`,
          );
        }
        replaceLines.push(lines[i]);
        i += 1;
      }
      if (!closedReplace) {
        throw new WekError(`unterminated REPLACE block (missing ${REPLACE_MARK})`);
      }
      blocks.push({
        search: searchLines.join("\n"),
        replace: replaceLines.join("\n"),
      });
    } else {
      if (nearSearch(t)) {
        throw new WekError(
          `malformed SEARCH marker (expected exactly "${SEARCH_MARK}"): ${t}`,
        );
      }
      outside.push(lines[i]);
      i += 1;
    }
  }
  if (!sawBlock) {
    return { mode: "whole", content };
  }
  if (outside.join("\n").trim() !== "") {
    throw new WekError(
      "content outside search/replace blocks is not allowed in patch mode",
    );
  }
  return { mode: "patch", blocks };
};

const countOccurrences =
(haystack: string, needle: string) => {
  if (needle.length === 0) return Number.POSITIVE_INFINITY;
  let count = 0;
  let from = 0;
  while (true) {
    const idx = haystack.indexOf(needle, from);
    if (idx === -1) break;
    count += 1;
    from = idx + needle.length;
  }
  return count;
};

export const applyPatch =
(original: string, blocks: SearchReplaceBlock[]) => {
  let result = original;
  for (const { search, replace } of blocks) {
    const count = countOccurrences(result, search);
    if (count === 0) {
      throw new WekError(`search block not found:\n${indent(search)}`);
    }
    if (count > 1) {
      throw new WekError(
        `search block matched ${count} times (must be exactly once):\n${indent(search)}`,
      );
    }
    result = result.replace(search, () => replace);
  }
  return result;
};
