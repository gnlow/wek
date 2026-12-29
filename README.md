# wek
```
deno install -g --allow-read --allow-write https://gnlow.dev/wek
```
```
I'm using markdown packer tool `wek`.
Keep the style between and including `wek start` ... `wek end`.
Then the tool can automatically update the file.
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
