#!/bin/sh
# Build an Alloy app. The program is an Eider library whose `main` is alloy.ei's `start`: Eider runs a `main`
# of its own beside the process's main thread, and a UI has to be on it.
#
#   sh scripts/app.sh <directory>          writes target/<name of the directory>
#   sh scripts/app.sh --dev <directory>    a development build: with ALLOY_DEV_URL=http://localhost:5173 the
#                                          window shows that dev server, with its hot reload
#   sh scripts/app.sh --types <directory>  prints the app's commands as TypeScript, and builds nothing else
#
# The same TypeScript goes to src/alloy/commands.d.ts when the app has a src/alloy. For it, `app_main` runs up to
# `app.run()`, so what it does before that is done at each build.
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
dev= types=
case $1 in --dev) dev=1; shift ;; --types) types=1; shift ;; esac
[ -f "$1/main.ei" ] || die "usage: scripts/app.sh [--dev | --types] <directory with a main.ei>"
app=$(cd "$1" && pwd -P)
[ "$(uname -s)" = Linux ] || die "only Linux has a host yet (README.md, Status)"
name=$(basename "$app")
out=$here/target/$name.build
mkdir -p "$out"
cc=${CC:-clang}
npm=
if [ -f "$app/package.json" ]; then
  npm=1
  [ -d "$app/node_modules" ] || (cd "$app" && npm install --no-audit --no-fund --loglevel error)
  # The program embeds dist, which `npm run build` makes; that needs the types, which come out of the program.
  if [ ! -d "$app/dist" ]; then mkdir "$app/dist"; echo 'Built for development: set ALLOY_DEV_URL.' > "$app/dist/index.html"; fi
fi
eider_pkg -C "$app" fetch > "$out/fetch.log" 2>&1 || { cat "$out/fetch.log"; exit 1; }
library() { (cd "$app" && ei build --lib main.ei -o "$out/app") > "$out/build.log" 2>&1 || { cat "$out/build.log"; exit 1; }; }

# The engine's functions are found while the program runs. The linker has to be told that they will be there: a
# library with their names and nothing in them stands for them. The program then names libdl.so.2 for it,
# which every glibc has; `-z lazy` has each looked up at its first call.
sed -n 's/^ *"\(\(g\|gdk\|gtk\|webkit\|jsc\|soup\)_[a-z0-9_]*\)",$/.globl \1\n.type \1,%function\n\1:/p' "$here/eider.toml" > "$out/engine.s"
$cc -shared -nostdlib -Wl,-soname,libdl.so.2 -x assembler "$out/engine.s" -o "$out/engine.so"
link() { # the program, more options
  to=$1
  shift
  # shellcheck disable=SC2086
  $cc -pie $CFLAGS -o "$to" -Wl,-u,eider_app_main,-u,eider_alloy__start "$out/libapp.a" "$out/engine.so" \
    -Wl,--defsym=main=eider_alloy__start,--defsym=alloy_app_main=eider_app_main "$@" \
    -Wl,-z,lazy '-Wl,--export-dynamic-symbol=eider_webkitgtk__*' '-Wl,--export-dynamic-symbol=eider_gtk__*' '-Wl,--export-dynamic-symbol=eider_bus__*' -lm -lpthread
}
library
# The commands as TypeScript: a program with this mark prints them instead of opening its window.
if [ -d "$app/src/alloy" ] || [ -n "$types" ]; then
  link "$out/types" '-Wl,--defsym=alloy_types=eider_app_main,--export-dynamic-symbol=alloy_types'
  "$out/types" > "$out/types.log" || { cat "$out/types.log" >&2; echo "app.sh: $name failed before app.run(), so its types are not known" >&2; exit 1; }
  sed -n '/^\/\/ Written by Alloy/,$p' "$out/types.log" > "$out/commands.d.ts" # what the app itself prints comes first
  [ -s "$out/commands.d.ts" ] || { cat "$out/types.log" >&2; echo "app.sh: $name ended before app.run(), so its types are not known" >&2; exit 1; }
  if [ -n "$types" ]; then cat "$out/commands.d.ts"; exit; fi
  [ "$(cat "$out/commands.d.ts")" = "$(cat "$app/src/alloy/commands.d.ts" 2> /dev/null)" ] || cp "$out/commands.d.ts" "$app/src/alloy/commands.d.ts"
fi
if [ -n "$npm" ] && [ -z "$dev" ]; then
  (cd "$app" && npm run build)
  library
fi
if [ -n "$dev" ]; then link "$here/target/$name" '-Wl,--defsym=alloy_dev=eider_app_main,--export-dynamic-symbol=alloy_dev'
else link "$here/target/$name"; fi
echo "built target/$name"
