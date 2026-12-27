#!/bin/sh
# Builds tests/smoke with `alloy build` and runs it in a window, with the Eider that the workflow has built.
here=$(cd "$(dirname "$0")/../.." && pwd -P)
T=$(mktemp -d)
trap 'rm -rf "$T"' EXIT
export EIDER_TOOLCHAIN="$here/target/eider-lang" ALLOY_OUT="$here/target"
export EIDER_CFLAGS='-Wl,-undefined,dynamic_lookup' # the shared library that `build --lib` also links leaves AppKit's symbols open
mkdir -p "$T/bin" "$T/home"
# There is no `eider` for macOS yet: this stands for it.
cat > "$T/bin/eider" <<'S'
#!/bin/sh
tool=$1; shift
case $tool in
  eiderc) exec "$EIDER_TOOLCHAIN/scripts/ei" "$@" ;;
  eider-pkg) exec "$EIDER_TOOLCHAIN/scripts/eider-pkg" "$@" ;;
esac
echo "eider: no $tool here" >&2; exit 1
S
chmod +x "$T/bin/eider"
PATH=$T/bin:$PATH; export PATH
sh "$here/scripts/alloy.sh" build "$here/tests/smoke" || { cat "$here"/target/smoke.build/*.log; exit 1; }
ls -l "$here/target/smoke"
HOME=$T/home "$here/target/smoke" > "$T/out" 2> "$T/err" & pid=$!
( sleep 90; kill $pid 2>/dev/null && echo "FAIL not done in 90 seconds" >> "$T/out" ) & watch=$!
wait $pid; code=$?
kill $watch 2>/dev/null
cat "$T/out"; echo "-- its errors"; tail -40 "$T/err"
if [ $code != 0 ]; then # where it was
  sleep 5; for f in "$HOME"/Library/Logs/DiagnosticReports/smoke*.ips; do [ -f "$f" ] && head -c 6000 "$f"; done
fi
[ $code = 0 ] && ! grep -q '^FAIL' "$T/out" && grep -q '^ok ' "$T/out" && grep -q '^ended$' "$T/out" && echo "ALL OK" && exit 0
echo "FAIL (exit $code)"; exit 1
