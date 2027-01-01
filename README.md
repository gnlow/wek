# wek
```
deno install -g --allow-read --allow-write https://gnlow.dev/wek
```
```
I'm using markdown packer tool `wek`.
Put codeblocks with filename exact same style as below.
The tool will read codes between the start/end marker.
You write the marker as is, including a pair of backtick.

`wek start`

**path/fileName.ts**
```ts
someCode()
```

**path2/file2.ts**
```ts
hello()
```

`wek end`

Then the tool can automatically update the file.
Put full codes of the changed files.
```
```
wek — bidirectional markdown packer

usage:
  wek pack [dir] [--include <glob>]... [--exclude <glob>]... [--out <file>]
  wek unpack [file] [--out <dir>] [--force]

examples:
  wek pack .
  wek pack src -o repo.md
  wek unpack repo.md -o restored
  cat repo.md | wek unpack -o restored
```
