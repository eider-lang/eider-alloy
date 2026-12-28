#!/bin/sh
# Build tests/smoke and run it in a real window (scripts/window.sh), once with each engine that is
# installed, at the same time. With both, the second as on a system without the preferred one: a broken
# libwebkitgtk-6.0 that is found first stands for one that is missing.
here=$(cd "$(dirname "$0")/.." && pwd -P)
T=$(mktemp -d)
trap 'rm -rf "$T"' EXIT
. "$here/scripts/window.sh"
sh "$here/scripts/alloy.sh" build "$here/tests/smoke" || exit $?
smoke=$here/target/smoke
export ALLOY_DEV_URL=http://127.0.0.1:9/ # a release build must not follow it
jobs=
[ -z "$exe" ] || export ALLOY_WM=user # the program that makes the desktop is the user too
for e in $engines; do
  has_engine "$e" || { echo "skip $e: not installed"; continue; }
  if [ -n "$jobs" ]; then
    mkdir "$T/broken"
    : > "$T/broken/libwebkitgtk-6.0.so.4"
    LD_LIBRARY_PATH=$T/broken in_window "$e" "$smoke" "" "$e" & jobs="$jobs $e:$!"
    continue
  fi
  in_window "$e" "$smoke" "$e" "$e" & jobs="$jobs $e:$!"
done
fail=0
for j in $jobs; do
  wait "${j#*:}" || fail=1
  echo "== ${j%:*}"
  grep -v '^SpiRegistry' "$T/${j%:*}/out"
done
[ $fail = 0 ] && echo "ALL OK"
exit $fail
