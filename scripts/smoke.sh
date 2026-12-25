#!/bin/sh
# Build tests/smoke and run it in a real window on a display of its own (Xvfb).
# WebKit's own sandbox needs user namespaces: ALLOY_NO_WEBKIT_SANDBOX=1 turns it off where a
# container has none. That is for this test only, whose page is ours.
here=$(cd "$(dirname "$0")/.." && pwd -P)
sh "$here/scripts/app.sh" "$here/tests/smoke" || exit $?
T=$(mktemp -d)
trap 'kill "$x" 2>/dev/null; rm -rf "$T"' EXIT
command -v Xvfb >/dev/null && command -v dbus-run-session >/dev/null || { echo "smoke.sh: needs Xvfb and dbus-run-session" >&2; exit 2; }
Xvfb -displayfd 3 -screen 0 1024x768x24 3> "$T/display" 2> "$T/xvfb.log" &
x=$!
for i in 1 2 3 4 5 6 7 8 9 10; do [ -s "$T/display" ] && break; sleep 0.5; done
[ -s "$T/display" ] || { cat "$T/xvfb.log"; exit 2; }
[ -z "$ALLOY_NO_WEBKIT_SANDBOX" ] || export WEBKIT_DISABLE_SANDBOX_THIS_IS_DANGEROUS=1
DISPLAY=:$(cat "$T/display") GDK_BACKEND=x11 XDG_RUNTIME_DIR=$T \
  timeout 60 dbus-run-session -- "$here/target/smoke" > "$T/out" 2> "$T/err"
code=$?
cat "$T/out"
if [ $code != 0 ] || grep -q '^FAIL' "$T/out" || ! grep -q '^ok ' "$T/out" || ! grep -q '^ended$' "$T/out"; then
  tail -30 "$T/err"
  echo "FAIL smoke (exit $code)"
  exit 1
fi
echo "ALL OK"
