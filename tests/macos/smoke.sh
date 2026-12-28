#!/bin/sh
# Packs tests/smoke with `alloy package dmg` and runs the app out of the disk image in a window, with the Eider that the workflow has built.
here=$(cd "$(dirname "$0")/../.." && pwd -P)
T=$(mktemp -d)
trap 'rm -rf "$T"' EXIT
export EIDER_TOOLCHAIN="$here/target/eider-lang" ALLOY_OUT="$here/target"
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
sh "$here/scripts/alloy.sh" package dmg "$here/tests/smoke" || { cat "$here"/target/smoke.build/*.log; exit 1; }
image=$(ls "$here"/target/smoke-0.1.0-*.dmg) && ls -l "$here/target/smoke" "$image"
hdiutil attach -quiet -nobrowse -mountpoint "$T/image" "$image" || { echo "FAIL the disk image does not open"; exit 1; }
[ -d "$T/image/Applications/Utilities" ] || { echo "FAIL no link to the applications"; exit 1; }
app="$here/target/installed/Smoke & Co.app" # macOS does not take links to an app in a temporary directory
rm -rf "$here/target/installed"; mkdir -p "$here/target/installed"
cp -R "$T/image/Smoke & Co.app" "$app" && hdiutil detach -quiet "$T/image"
plutil -lint "$app/Contents/Info.plist" && codesign --verify --strict --verbose=2 "$app" || { echo "FAIL the bundle"; exit 1; }
file "$app/Contents/Resources/icon.icns" | grep -q 'Mac OS X icon' || { echo "FAIL the icon"; exit 1; }
vtool -show-build "$app/Contents/MacOS/smoke" | grep -q 'minos 11.0' || { echo "FAIL it needs a newer macOS"; vtool -show-build "$app/Contents/MacOS/smoke"; exit 1; }
# The user: does what the app asks for in the file did/do, with real keys, and says so in a file of that name (scripts/window.sh).
mkdir "$T/did"
T_REAL=$(cd "$T" && pwd -P)
mkdir -p "$here/target/seen"
see() { screencapture -x -t jpg "$here/target/seen/$1.jpg"; }
keys() { osascript -e "tell application \"System Events\" to $1"; }
tray() { # the icons at the right are the second menu bar of a process
  osascript -e 'tell application "System Events" to tell process "smoke" to click menu bar item 1 of menu bar 2' & sleep 1; see "tray-$1"
  osascript -e "tell application \"System Events\" to tell process \"smoke\" to click menu item \"$1\" of menu 1 of menu bar item 1 of menu bar 2"
}
notices() { osascript -e 'tell application "System Events" to tell process "NotificationCenter" to get entire contents of windows' || osascript -e 'tell application "System Events" to get name of every process'; }
user() {
  last=
  while sleep 0.1; do
    what=$(cat "$T/did/do" 2>/dev/null)
    [ "$what" != "$last" ] || continue
    last=$what did=done
    case $what in
      place) mkdir "$T/files"; echo one > "$T/files/one.txt"; echo two > "$T/files/two.dat"; did=$(cd "$T/files" && pwd -P) ;;
      open) sleep 0.5; keys 'keystroke "o" using command down' ;;
      pick) sleep 2; see pick; keys 'keystroke "g" using {command down, shift down}'; sleep 1; keys "keystroke \"$T_REAL/files/one.txt\""; sleep 1; keys 'key code 36'; sleep 1; keys 'key code 36' ;;
      enter*) sleep 2; see "$what"; keys 'key code 36' ;;
      escape*) sleep 2; see "$what"; keys 'key code 53' ;;
      paste) sleep 0.3; keys 'keystroke "a" using command down'; sleep 0.2; keys 'keystroke "v" using command down'; sleep 0.5 ;;
      paste-elsewhere) did=$(LC_CTYPE=en_US.UTF-8 pbpaste) ;;
      copy-elsewhere) printf 'from elsewhere' | pbcopy ;;
      first) echo done > "$T/did/first"; sleep 2; see first; keys 'key code 125'; sleep 0.3; keys 'key code 36' ;;
      start) "$app/Contents/MacOS/smoke" "$T/files/one.txt" 'alloy-smoke://x?a=1&b=2' --not-this; did=$? ;;
      link) open 'alloy-smoke://open/7' || /System/Library/Frameworks/CoreServices.framework/Frameworks/LaunchServices.framework/Support/lsregister -dump | grep -i -B3 -A12 'alloy.smoke' > "$here/target/seen/links.txt" ;;
      tray1) tray One ;;
      tray2) tray Two ;;
      allow) sleep 2; see allow; notices > "$here/target/seen/allow.txt" 2>&1 ;;
      click) sleep 2; see click; notices > "$here/target/seen/click.txt" 2>&1 ;;
    esac
    echo "$did" > "$T/did/$what"
  done
}
user 2> "$T/user.log" & user=$!
# GitHub's Macs do not run what shows notices.
pgrep -x NotificationCenter > /dev/null || { open -g /System/Library/CoreServices/NotificationCenter.app; sleep 2; pgrep -lx 'NotificationCenter|usernoted'; }
touch "$T/out" "$T/err"
# As the Finder starts it; it says "ended" when it has ended in order.
open -W --env ALLOY_TEST_DESKTOP="$T/did" --env HOME="$T/home" --stdout "$T/out" --stderr "$T/err" "$app" & pid=$!
( sleep 150; pkill -f "$app/Contents/MacOS/smoke" && echo "FAIL not done in 150 seconds" >> "$T/out" ) & watch=$!
wait $pid; code=$?
kill $watch $user 2>/dev/null
cat "$T/out"; echo "-- its errors"; tail -40 "$T/err"; cat "$T/user.log"
if ! grep -q '^ended$' "$T/out"; then # where it was
  sleep 5; for f in "$HOME"/Library/Logs/DiagnosticReports/smoke*.ips; do [ -f "$f" ] && head -c 6000 "$f"; done
fi
[ $code = 0 ] && ! grep -q '^FAIL' "$T/out" && grep -q '^ok ' "$T/out" && grep -q '^ended$' "$T/out" && echo "ALL OK" && exit 0
echo "FAIL (exit $code)"; exit 1
