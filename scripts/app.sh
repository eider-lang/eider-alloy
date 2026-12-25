#!/bin/sh
# Build an Alloy app: the program as an Eider library, linked with the native host, which has `main`.
#
#   sh scripts/app.sh <directory>     writes target/<name of the directory>
#
# The directory has an eider.toml that depends on alloy, and a main.ei with `export fn app_main()`.
# Linux only for now. Needs an Eider toolchain (scripts/env.sh), a C compiler and the development
# files of GTK 4 and WebKitGTK 6.0. An `alloy build` command is to replace this script.
set -e
here=$(cd "$(dirname "$0")/.." && pwd -P)
. "$here/scripts/env.sh"
[ -f "$1/main.ei" ] || die "usage: scripts/app.sh <directory with a main.ei>"
app=$(cd "$1" && pwd -P)
[ "$(uname -s)" = Linux ] || die "only Linux has a host yet (README.md, Status)"
pkg-config --exists webkitgtk-6.0 gtk4 || die "GTK 4 and WebKitGTK 6.0 are missing: install webkitgtk6.0-devel (Fedora) or libwebkitgtk-6.0-dev (Debian, Ubuntu)"
name=$(basename "$app")
out=$here/target/$name.build
mkdir -p "$out"
eider_pkg -C "$app" fetch > "$out/fetch.log" 2>&1 || { cat "$out/fetch.log"; exit 1; }
(cd "$app" && ei build --lib main.ei -o "$out/app") > "$out/build.log" 2>&1 || { cat "$out/build.log"; exit 1; }
{
  echo 'static const char kBridge[] ='
  sed 's/\\/\\\\/g; s/"/\\"/g; s/^/  "/; s/$/\\n"/' "$here/js/bridge.js"
  echo ';'
} > "$out/bridge.h"
# shellcheck disable=SC2046
${CC:-cc} -O2 -Wall $CFLAGS -I "$out" $(pkg-config --cflags webkitgtk-6.0 gtk4) "$here/native/linux/host.c" "$out/libapp.a" \
  -o "$here/target/$name" $(pkg-config --libs webkitgtk-6.0 gtk4) -lm -lpthread
echo "built target/$name"
