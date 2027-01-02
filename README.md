# wek
```
deno install -g --allow-read --allow-write https://gnlow.dev/wek
```
````
I'm using markdown packer tool `wek`.
Put codeblocks with filename exact same style as below.
The tool will read codes between the start/end marker.
You write the marker as is, including a pair of backtick.

There are two ways to update a file:

- **Whole mode** — just put the full new content. Use this when the file is new
  or fully rewritten. No search/replace block means whole mode.
- **Patch mode** — put one or more search/replace blocks. Use this for small
  edits. Each block must match exactly one place in the current file.

Search/replace block syntax (aider style):

```
<<<<<<< SEARCH
old text to find
=======
new text to write
>>>>>>> REPLACE
```

Rules:
- Don't mix full content and search/replace blocks in the same file.
- In patch mode, nothing but whitespace may sit outside the search/replace blocks.
- A SEARCH snippet must match exactly once. If it matches zero or multiple places,
  the whole update is refused and no file is changed.

`wek start`

**path/fileName.ts**
```ts
someCode()
```

**path2/file2.ts**
```ts
<<<<<<< SEARCH
hello()
=======
hello("world")
>>>>>>> REPLACE
```

`wek end`

Then the tool can automatically update the file.
Changed files can be sent in whole mode or patch mode.
````
```
wek — bidirectional markdown packer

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
```
