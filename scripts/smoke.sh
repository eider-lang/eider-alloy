#!/bin/sh
# Build tests/smoke and run it in a real window on a display of its own (Xvfb), once with each engine
# that is installed, at the same time. With both, also as on a system without the preferred one: a
# broken libwebkitgtk-6.0 that is found first stands for one that is missing.
# WebKit's own sandbox needs user namespaces: ALLOY_NO_WEBKIT_SANDBOX=1 turns it off where a
# container has none. That is for this test only, whose page is ours.
here=$(cd "$(dirname "$0")/.." && pwd -P)
sh "$here/scripts/app.sh" "$here/tests/smoke" || exit $?
command -v Xvfb >/dev/null && command -v dbus-run-session >/dev/null || { echo "smoke.sh: needs Xvfb and dbus-run-session" >&2; exit 2; }
[ -z "$ALLOY_NO_WEBKIT_SANDBOX" ] || export WEBKIT_DISABLE_SANDBOX_THIS_IS_DANGEROUS=1
T=$(mktemp -d)
trap 'rm -rf "$T"' EXIT

one() { # name of the run, ALLOY_ENGINE ("" to let the host choose), the engine it must use
  d=$T/$1
  mkdir -m 700 "$d"
  Xvfb -displayfd 3 -screen 0 1024x768x24 3> "$d/display" 2> "$d/xvfb.log" &
  x=$!
  for i in 1 2 3 4 5 6 7 8 9 10; do [ -s "$d/display" ] && break; sleep 0.5; done
  if [ -s "$d/display" ]; then
    ALLOY_ENGINE=$2 ALLOY_ENGINE_LOG=1 DISPLAY=:$(cat "$d/display") GDK_BACKEND=x11 XDG_RUNTIME_DIR=$d \
      timeout 60 dbus-run-session -- "$here/target/smoke" > "$d/out" 2> "$d/err"
    code=$?
  else
    cp "$d/xvfb.log" "$d/err"; : > "$d/out"; code=2
  fi
  kill "$x" 2>/dev/null
  if [ $code != 0 ] || grep -q '^FAIL' "$d/out" || ! grep -q '^ok ' "$d/out" || ! grep -q '^ended$' "$d/out" || ! grep -q "^alloy: engine $3: used" "$d/err"; then
    tail -30 "$d/err" >> "$d/out"
    echo "FAIL smoke, $1 (exit $code)" >> "$d/out"
    return 1
  fi
}

jobs=
for e in webkitgtk-6.0 webkit2gtk-4.1; do
  [ -f "$here/target/smoke.build/$e.so" ] || { echo "skip $e: not installed"; continue; }
  one "$e" "$e" "$e" & jobs="$jobs $e:$!"
done
case $jobs in *6.0*4.1*)
  mkdir "$T/broken"
  : > "$T/broken/libwebkitgtk-6.0.so.4"
  LD_LIBRARY_PATH=$T/broken one fallback "" webkit2gtk-4.1 & jobs="$jobs fallback:$!"
esac
fail=0
for j in $jobs; do
  wait "${j#*:}" || fail=1
  echo "== ${j%:*}"
  grep -v '^SpiRegistry' "$T/${j%:*}/out"
done
[ $fail = 0 ] && echo "ALL OK"
exit $fail
