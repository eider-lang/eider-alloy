#!/bin/sh
# Build an Alloy app. The program is an Eider library whose `main` is alloy.ei's `start`: Eider runs a `main`
# of its own beside the process's main thread, and a UI has to be on it.
#
#   sh scripts/app.sh <directory>          writes target/<name of the directory>
#   sh scripts/app.sh --dev <directory>    a development build: with ALLOY_DEV_URL=http://localhost:5173 the
#                                          window shows that dev server, with its hot reload
#
# If the directory has a package.json, its `npm run build` is run first (`npm install` too, the first time);
# a development build skips it, since the page comes from the dev server.
#
# The directory has an eider.toml that depends on alloy, and a main.ei with `export fn app_main()`.
# The program is not linked with GTK or WebKit, and building it does not need them: it loads the engine that
# is installed where it runs (webkitgtk.ei).
#
# Linux only for now. Needs an Eider toolchain (scripts/env.sh) and clang, which Eider needs too. An `alloy build` command is to replace this script.
set -e
here=$(cd "$(dirname "$0")/.." && pwd -P)
. "$here/scripts/env.sh"
dev=
if [ "$1" = --dev ]; then dev='-Wl,--defsym=alloy_dev=eider_app_main,--export-dynamic-symbol=alloy_dev'; shift; fi
[ -f "$1/main.ei" ] || die "usage: scripts/app.sh [--dev] <directory with a main.ei>"
app=$(cd "$1" && pwd -P)
[ "$(uname -s)" = Linux ] || die "only Linux has a host yet (README.md, Status)"
name=$(basename "$app")
out=$here/target/$name.build
mkdir -p "$out"
if [ -f "$app/package.json" ]; then
  [ -d "$app/node_modules" ] || (cd "$app" && npm install --no-audit --no-fund --loglevel error)
  if [ -z "$dev" ]; then (cd "$app" && npm run build)
  elif [ ! -d "$app/dist" ]; then mkdir "$app/dist"; echo 'Built for development: set ALLOY_DEV_URL.' > "$app/dist/index.html"; fi
fi
eider_pkg -C "$app" fetch > "$out/fetch.log" 2>&1 || { cat "$out/fetch.log"; exit 1; }
(cd "$app" && ei build --lib main.ei -o "$out/app") > "$out/build.log" 2>&1 || { cat "$out/build.log"; exit 1; }
# The engine's functions are found while the program runs. The linker has to be told that they will be there: a
# library with their names and nothing in them stands for them. The program then names libdl.so.2 for it,
# which every glibc has; `-z lazy` has each looked up at its first call.
sed -n 's/^ *"\(\(g\|gtk\|webkit\|jsc\|soup\)_[a-z0-9_]*\)",$/.globl \1\n.type \1,%function\n\1:/p' "$here/eider.toml" > "$out/engine.s"
cc=${CC:-clang}
$cc -shared -nostdlib -Wl,-soname,libdl.so.2 -x assembler "$out/engine.s" -o "$out/engine.so"
# shellcheck disable=SC2086
$cc -pie $CFLAGS -o "$here/target/$name" -Wl,-u,eider_app_main,-u,eider_alloy__start "$out/libapp.a" "$out/engine.so" \
  -Wl,--defsym=main=eider_alloy__start,--defsym=alloy_app_main=eider_app_main $dev \
  -Wl,-z,lazy '-Wl,--export-dynamic-symbol=eider_webkitgtk__*' -lm -lpthread
echo "built target/$name"
