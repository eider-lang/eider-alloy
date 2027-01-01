#!/bin/sh
# Write the C functions that the modules declare into the [ffi] table of eider.toml, which has to list them all.
#
#   sh scripts/symbols.sh           after a change to an extern "c"
#   sh scripts/symbols.sh check     fail when it is not up to date
cd "$(dirname "$0")/.." || exit 1
new=$({
  sed '/^symbols = \[/,$d' eider.toml
  echo 'symbols = ['
  sed -n 's/^\(private \)\{0,1\}extern "c" fn \([A-Za-z0-9_]*\)(.*/    "\2",/p' ./*.ei | LC_ALL=C sort -u
  echo ']'
})
# On Windows each name of host.mark has a place in a list.
for n in $(grep -ho 'host\.marked_as("[^"]*"\|host\.mark("[^"]*"' ./*.ei | sed 's/.*("//; s/"//' | sort -u); do
  sed -n '/^private fn kept/,/^}/p' host.ei | grep -q "\"$n\"" || { echo "host.ei: kept() has no place for $n" >&2; exit 1; }
done
[ "$new" = "$(cat eider.toml)" ] && exit 0
[ "$1" != check ] || { echo "eider.toml: the symbols are not those of the modules: sh scripts/symbols.sh" >&2; exit 1; }
printf '%s\n' "$new" > eider.toml
