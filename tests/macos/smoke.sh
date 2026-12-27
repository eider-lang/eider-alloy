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
# The user: does what the app asks for in the file did/do, with real keys, and says so in a file of that name (scripts/window.sh).
mkdir "$T/did"
T_REAL=$(cd "$T" && pwd -P)
mkdir -p "$here/target/seen"
see() { screencapture -x -t jpg "$here/target/seen/$1.jpg"; }
keys() { osascript -e "tell application \"System Events\" to $1"; }
user() {
  last=
  while sleep 0.1; do
    what=$(cat "$T/did/do" 2>/dev/null)
    [ "$what" != "$last" ] || continue
    last=$what did=done
    case $what in
      place) mkdir "$T/files"; echo one > "$T/files/one.txt"; echo two > "$T/files/two.dat"; did=$(cd "$T/files" && pwd -P) ;;
      open) sleep 0.5; keys 'keystroke "o" using command down' ;;
      pick) sleep 2; see pick1; keys 'keystroke "g" using {command down, shift down}'; sleep 1; keys "keystroke \"$T_REAL/files/one.txt\""; sleep 1; see pick2; keys 'key code 36'; sleep 1; see pick3; keys 'key code 36' ;;
      enter*) sleep 2; see "$what"; keys 'key code 36' ;;
      escape*) sleep 2; see "$what"; keys 'key code 53' ;;
      paste) sleep 0.3; keys 'keystroke "a" using command down'; sleep 0.2; keys 'keystroke "v" using command down'; sleep 0.5 ;;
      paste-elsewhere) did=$(LC_CTYPE=en_US.UTF-8 pbpaste) ;;
      copy-elsewhere) printf 'from elsewhere' | pbcopy ;;
      first) echo done > "$T/did/first"; sleep 2; see first; keys 'key code 125'; sleep 0.3; keys 'key code 36' ;;
    esac
    echo "$did" > "$T/did/$what"
  done
}
user 2> "$T/user.log" & user=$!
ALLOY_TEST_DESKTOP=$T/did HOME=$T/home "$here/target/smoke" > "$T/out" 2> "$T/err" & pid=$!
( sleep 110; kill $pid 2>/dev/null && echo "FAIL not done in 110 seconds" >> "$T/out" ) & watch=$!
wait $pid; code=$?
kill $watch $user 2>/dev/null
cat "$T/out"; echo "-- its errors"; tail -40 "$T/err"; cat "$T/user.log"
if [ $code != 0 ]; then # where it was
  sleep 5; for f in "$HOME"/Library/Logs/DiagnosticReports/smoke*.ips; do [ -f "$f" ] && head -c 6000 "$f"; done
fi
[ $code = 0 ] && ! grep -q '^FAIL' "$T/out" && grep -q '^ok ' "$T/out" && grep -q '^ended$' "$T/out" && echo "ALL OK" && exit 0
echo "FAIL (exit $code)"; exit 1
