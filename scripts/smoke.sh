#!/bin/sh
# Build tests/smoke and run it in a real window (scripts/window.sh), once with each engine that is
# installed, at the same time. With both, also as on a system without the preferred one: a broken
# libwebkitgtk-6.0 that is found first stands for one that is missing.
here=$(cd "$(dirname "$0")/.." && pwd -P)
sh "$here/scripts/app.sh" "$here/tests/smoke" || exit $?
T=$(mktemp -d)
trap 'rm -rf "$T"' EXIT
. "$here/scripts/window.sh"
smoke=$here/target/smoke
export ALLOY_DEV_URL=http://127.0.0.1:9/ # a release build must not follow it
jobs=
for e in webkitgtk-6.0 webkit2gtk-4.1; do
  [ -f "$smoke.build/$e.so" ] || { echo "skip $e: not installed"; continue; }
  in_window "$e" "$smoke" "$e" "$e" & jobs="$jobs $e:$!"
done
case $jobs in *6.0*4.1*)
  mkdir "$T/broken"
  : > "$T/broken/libwebkitgtk-6.0.so.4"
  LD_LIBRARY_PATH=$T/broken in_window fallback "$smoke" "" webkit2gtk-4.1 & jobs="$jobs fallback:$!"
esac
fail=0
for j in $jobs; do
  wait "${j#*:}" || fail=1
  echo "== ${j%:*}"
  grep -v '^SpiRegistry' "$T/${j%:*}/out"
done
[ $fail = 0 ] && echo "ALL OK"
exit $fail
