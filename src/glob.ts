const escapeRegex =
(s: string) =>
  s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export const globBody =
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

export const toGlobRe =
(pattern: string) =>
  globToRegExp(pattern.includes("/") ? pattern : "**/" + pattern);
