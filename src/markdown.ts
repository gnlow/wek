export type WekFile = {
  path: string,
  content: string,
};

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

export const langOf =
(path: string) => {
  const i = path.lastIndexOf(".");
  const ext = i === -1 ? "" : path.slice(i + 1).toLowerCase();
  return langMap[ext] ?? "";
};

export const fenceFor =
(content: string) => {
  const longest = (content.match(/`+/g) ?? []).reduce(
    (m, r) => Math.max(m, r.length),
    0,
  );
  return "`".repeat(Math.max(3, longest + 1));
};

export const renderFile =
(path: string, content: string) => {
  const body = content.replaceAll("\r\n", "\n");
  const fence = fenceFor(body);
  const lang = langOf(path);
  const tail = body.endsWith("\n") ? body : body + "\n";
  return `**${path}**\n${fence}${lang}\n${tail}${fence}`;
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
