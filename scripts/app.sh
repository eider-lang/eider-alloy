#!/bin/sh
# Build an Alloy app: the program as an Eider library, linked with the native host, which has `main`.
#
#   sh scripts/app.sh <directory>          writes target/<name of the directory>
#   sh scripts/app.sh --dev <directory>    a development build: with ALLOY_DEV_URL=http://localhost:5173 the
#                                          window shows that dev server, with its hot reload
#
# If the directory has a package.json, its `npm run build` is run first (`npm install` too, the first time);
# a development build skips it, since the page comes from the dev server.
#
# The directory has an eider.toml that depends on alloy, and a main.ei with `export fn app_main()`.
# The program carries every engine (native/engine.h) whose development files are here, and takes the
# first that works where it runs: WebKitGTK 6.0 (GTK 4), else 4.1 (GTK 3). ALLOY_ENGINES names the ones to
# build instead, and then each must be there.
#
# Linux only for now. Needs an Eider toolchain (scripts/env.sh), a C compiler and one of the engines. An `alloy build` command is to replace this script.
set -e
here=$(cd "$(dirname "$0")/.." && pwd -P)
. "$here/scripts/env.sh"
dev=
if [ "$1" = --dev ]; then dev=-DALLOY_DEV; shift; fi
[ -f "$1/main.ei" ] || die "usage: scripts/app.sh [--dev] <directory with a main.ei>"
app=$(cd "$1" && pwd -P)
[ "$(uname -s)" = Linux ] || die "only Linux has a host yet (README.md, Status)"
gtk_of() { case $1 in webkitgtk-6.0) echo gtk4 ;; webkit2gtk-4.1) echo gtk+-3.0 ;; *) die "no engine is called $1" ;; esac; }
engines=
jobs=
for e in ${ALLOY_ENGINES:-webkitgtk-6.0 webkit2gtk-4.1}; do
  gtk=$(gtk_of "$e") || exit 2
  if pkg-config --exists "$e" "$gtk"; then engines="$engines $e"
  elif [ -n "$ALLOY_ENGINES" ]; then die "the development files of $e are missing"; fi
done
[ -n "$engines" ] || die "no engine: install webkitgtk6.0-devel (Fedora) or libwebkitgtk-6.0-dev (Debian, Ubuntu)"
name=$(basename "$app")
out=$here/target/$name.build
mkdir -p "$out"
if [ -f "$app/package.json" ]; then
  [ -d "$app/node_modules" ] || (cd "$app" && npm install --no-audit --no-fund --loglevel error)
  if [ -z "$dev" ]; then (cd "$app" && npm run build)
  elif [ ! -d "$app/dist" ]; then mkdir "$app/dist"; echo 'Built for development: set ALLOY_DEV_URL.' > "$app/dist/index.html"; fi
fi
rm -f "$out"/*.so # engines of an earlier build
eider_pkg -C "$app" fetch > "$out/fetch.log" 2>&1 || { cat "$out/fetch.log"; exit 1; }
(cd "$app" && ei build --lib main.ei -o "$out/app") > "$out/build.log" 2>&1 || { cat "$out/build.log"; exit 1; }
{
  echo 'static const char kBridge[] ='
  sed 's/\\/\\\\/g; s/"/\\"/g; s/^/  "/; s/$/\\n"/' "$here/js/bridge.js"
  echo ';'
} > "$out/bridge.h"
# shellcheck disable=SC2046,SC2086
for e in $engines; do
  ${CC:-cc} -O2 -Wall $CFLAGS -shared -fPIC -fvisibility=hidden -s -I "$out" $(pkg-config --cflags "$e" "$(gtk_of "$e")") \
    "$here/native/linux/webkitgtk.c" -o "$out/$e.so" -Wl,-z,defs $(pkg-config --libs "$e" "$(gtk_of "$e")") &
  jobs="$jobs $!"
done
for j in $jobs; do wait "$j"; done
i=0
: > "$out/engines.s"
: > "$out/engines.h"
table=
for e in $engines; do
  printf '.section .rodata\n.balign 16\n.globl alloy_so%s, alloy_so%s_end\nalloy_so%s:\n.incbin "%s"\nalloy_so%s_end:\n.byte 0\n' $i $i $i "$out/$e.so" $i >> "$out/engines.s"
  echo "extern const unsigned char alloy_so$i[], alloy_so${i}_end[];" >> "$out/engines.h"
  table="$table{\"$e\", alloy_so$i, alloy_so${i}_end}, "
  i=$((i + 1))
done
echo '.section .note.GNU-stack,"",%progbits' >> "$out/engines.s"
echo "static const Library kLibraries[] = {$table};" >> "$out/engines.h"
# shellcheck disable=SC2086
${CC:-cc} -O2 -Wall $CFLAGS $dev -I "$out" "$here/native/host.c" "$here/native/linux/engines.c" "$out/engines.s" "$out/libapp.a" \
  -o "$here/target/$name" -ldl -lm -lpthread
echo "built target/$name with$engines"
