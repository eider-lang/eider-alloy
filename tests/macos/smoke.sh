#!/bin/sh
# Packs tests/smoke with `alloy package dmg` and runs the app out of the disk image in a window.
here=$(cd "$(dirname "$0")/../.." && pwd -P)
T=$(mktemp -d)
trap 'rm -rf "$T"' EXIT
mkdir -p "$T/home"
export ALLOY_OUT="$here/target"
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
# With the pointer: from the middle of the app's first window, held, to the right and down.
carry() {
  osascript -l JavaScript -e '
    ObjC.import("CoreGraphics")
    const [x, y] = Application("System Events").processes.byName("smoke").windows[0].position()
    const send = (kind, at) => { $.CGEventPost($.kCGHIDEventTap, $.CGEventCreateMouseEvent($(), kind, { x: x + 200 + at * 15, y: y + 200 + at * 8 }, $.kCGMouseButtonLeft)); delay(0.1) }
    send($.kCGEventMouseMoved, 0)
    send($.kCGEventLeftMouseDown, 0)
    for (let i = 1; i < 13; i++) send($.kCGEventLeftMouseDragged, i)
    delay(0.5)
    send($.kCGEventLeftMouseUp, 12)
    send($.kCGEventMouseMoved, -12)'
}
# What the screen shows in its middle, where the second window is: red, green and blue.
middle() {
  see through
  screencapture -x -t bmp "$T/screen.bmp"
  python3 -c 'import struct, sys
b = open(sys.argv[1], "rb").read()
at, w, h, bits = struct.unpack_from("<I", b, 10)[0], *struct.unpack_from("<ii", b, 18), struct.unpack_from("<H", b, 28)[0] // 8
i = at + (abs(h) // 2) * ((w * bits + 3) // 4 * 4) + w // 2 * bits
print(b[i + 2], b[i + 1], b[i])' "$T/screen.bmp"
}
user() {
  last=
  while sleep 0.1; do
    what=$(cat "$T/did/do" 2>/dev/null)
    [ "$what" != "$last" ] || continue
    last=$what did=done
    case $what in
      signs) sleep 1; see signs ;;
      through) did=$(middle) ;;
      carry*) carry 2>> "$T/user.log" ;;
      place) mkdir "$T/files"; echo one > "$T/files/one.txt"; echo two > "$T/files/two.dat"; did=$(cd "$T/files" && pwd -P) ;;
      open) sleep 0.5; keys 'keystroke "o" using command down' ;;
      pick) sleep 2; see pick; keys 'keystroke "g" using {command down, shift down}'; sleep 1; keys "keystroke \"$T_REAL/files/one.txt\""; sleep 1; keys 'key code 36'; sleep 1; keys 'key code 36' ;;
      enter*) sleep 2; see "$what"; keys 'key code 36' ;;
      escape*) sleep 2; see "$what"; keys 'key code 53' ;;
      paste) sleep 0.3; keys 'keystroke "a" using command down'; sleep 0.2; keys 'keystroke "v" using command down'; sleep 0.5 ;;
      paste-elsewhere) did=$(LC_CTYPE=en_US.UTF-8 pbpaste) ;;
      copy-elsewhere) printf 'from elsewhere' | pbcopy ;;
      first) echo done > "$T/did/first"; sleep 2; see first; keys 'keystroke "h"'; sleep 0.3; keys 'key code 36' ;;
      start) "$app/Contents/MacOS/smoke" "$T/files/one.txt" 'alloy-smoke://x?a=1&b=2' --not-this; did=$? ;;
      link) open 'alloy-smoke://open/7' || /System/Library/Frameworks/CoreServices.framework/Frameworks/LaunchServices.framework/Support/lsregister -dump | grep -i -B3 -A12 'alloy.smoke' > "$here/target/seen/links.txt" ;;
      login) did=$(plutil -lint - < "$T/home/Library/LaunchAgents/org.example.alloy_smoke.plist" | sed 's/.*: //'; grep -c /usr/bin/open "$T"/home/Library/LaunchAgents/*.plist) ;;
      login2) ls "$T"/home/Library/LaunchAgents/*.plist 2> /dev/null || did=gone ;;
      background) osascript -e 'tell application "Finder" to activate'; sleep 1; keys 'keystroke "n" using {control down, option down}' ;;
      dark) keys 'tell appearance preferences to set dark mode to true'; sleep 1; see dark ;;
      light) keys 'tell appearance preferences to set dark mode to false' ;;
      tray1) tray One ;;
      tray2) tray Two ;;
    esac
    echo "$did" > "$T/did/$what"
  done
}
# A keychain of its own, which nobody has to open.
mkdir -p "$T/home/Library/Keychains" "$T/home/Library/Preferences"
( export HOME="$T/home"; security create-keychain -p x login.keychain && security default-keychain -s login.keychain && security list-keychains -s login.keychain && security unlock-keychain -p x login.keychain && security set-keychain-settings login.keychain ) || echo "note: no keychain for the test"
user 2> "$T/user.log" & user=$!
touch "$T/out" "$T/err"
# As the Finder starts it; it says "ended" when it has ended in order.
open -W --env ALLOY_TEST_DESKTOP="$T/did" --env HOME="$T/home" --stdout "$T/out" --stderr "$T/err" "$app" & pid=$!
( sleep 150; pkill -f "$app/Contents/MacOS/smoke" && echo "FAIL not done in 150 seconds" >> "$T/out" ) & watch=$!
wait $pid; code=$?
for i in 1 2 3 4 5 6 7 8 9 10; do pgrep -f "$app/Contents/MacOS/smoke" > /dev/null || break; sleep 0.5; done # `open` may be back before the app has ended
kill $watch $user 2>/dev/null
cat "$T/out"; echo "-- its errors"; tail -40 "$T/err"; cat "$T/user.log"
if ! grep -q '^ended$' "$T/out"; then # where it was
  echo "-- the last it was asked for: $(cat "$T/did/do")"
  # macOS takes its time to write the report of a crash
  for i in $(seq 45); do ls "$HOME"/Library/Logs/DiagnosticReports/smoke*.ips > /dev/null 2>&1 && break; sleep 1; done
  sleep 2; for f in "$HOME"/Library/Logs/DiagnosticReports/smoke*.ips; do [ -f "$f" ] && head -c 12000 "$f"; done
  log show --last 3m --style compact --predicate '(eventMessage CONTAINS "org.example.alloy-smoke" AND (process == "launchd" OR process == "runningboardd" OR process == "ReportCrash")) OR (process == "smoke" AND messageType >= 16)' 2> /dev/null | tail -40 | cut -c1-400
fi
[ $code = 0 ] && ! grep -q '^FAIL' "$T/out" && grep -q '^ok ' "$T/out" && grep -q '^ended$' "$T/out" && echo "ALL OK" && exit 0
echo "FAIL (exit $code)"; exit 1
