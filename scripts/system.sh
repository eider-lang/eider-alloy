#!/bin/sh
# Build tests/system and run it with each engine that is installed: the desktop's services (system.ei), the tray, links and a
# second start, against tests/system/desk.py and GNOME's keyring. Needs python3 with gi, and gnome-keyring.
here=$(cd "$(dirname "$0")/.." && pwd -P)
T=$(mktemp -d)
trap 'rm -rf "$T"' EXIT
. "$here/scripts/window.sh"
if [ -n "$exe" ]; then
  sh "$here/scripts/alloy.sh" build "$here/tests/windows/system" || exit $?
  export ALLOY_TEST_PLACE="$T/home" WINDOW_HOME="$T/home" ALLOY_TEST_KEY="Software\\alloy-test-$$"
  trap 'reg delete "HKCU\\$ALLOY_TEST_KEY" //f > /dev/null 2>&1; rm -rf "$T"' EXIT
  in_window system "$here/target/system" webview2 webview2; fail=$?
  cat "$T/system/out"
  [ $fail = 0 ] && echo "ALL OK"
  exit $fail
fi
sh "$here/scripts/alloy.sh" build "$here/tests/system" || exit $?
/usr/bin/python3 -c 'from gi.repository import Gio' && command -v gnome-keyring-daemon > /dev/null || { echo "system.sh: needs python3 with gi, and gnome-keyring" >&2; exit 2; }
cat > "$T/run" <<'X'
#!/bin/sh
export ALLOY_TEST_PLACE=$XDG_RUNTIME_DIR/place DBUS_SYSTEM_BUS_ADDRESS=$DBUS_SESSION_BUS_ADDRESS LC_ALL=de_CH.UTF-8
mkdir -p "$ALLOY_TEST_PLACE/data/applications"
echo one > "$ALLOY_TEST_PLACE/a b.txt"
export XDG_DATA_HOME=$ALLOY_TEST_PLACE/data XDG_CONFIG_HOME=$ALLOY_TEST_PLACE/config XDG_CACHE_HOME=$ALLOY_TEST_PLACE/cache XDG_STATE_HOME=$ALLOY_TEST_PLACE/state
# A copy, because the program itself asks for a right that containers do not give. And as root without root's rights: it
# refuses to run with some of them, which is what root has in a container.
cp "$(command -v gnome-keyring-daemon)" "$XDG_RUNTIME_DIR/keyring"
less=
[ "$(id -u)" != 0 ] || less="setpriv --bounding-set=-all --inh-caps=-all"
printf password | $less "$XDG_RUNTIME_DIR/keyring" --unlock --control-directory="$XDG_RUNTIME_DIR" --components=secrets > "$XDG_RUNTIME_DIR/keyring.log" 2>&1
# as if the app had crashed the last time
mkdir -p "$XDG_STATE_HOME/org.example.alloy-test" && echo 999999999 > "$XDG_STATE_HOME/org.example.alloy-test/running"
/usr/bin/python3 "$ALLOY_TEST_DESK" 2> "$XDG_RUNTIME_DIR/desk.log" & desk=$!
sleep 1
"$ALLOY_TEST_APP"
code=$?
kill $desk
sed 's/^/desk: /' "$XDG_RUNTIME_DIR/desk.log" | grep -v Warning | head -20
exit $code
X
chmod +x "$T/run"
export ALLOY_TEST_DESK=$here/tests/system/desk.py ALLOY_TEST_APP=$here/target/system
jobs=
for e in $engines; do
  has_engine "$e" || { echo "skip $e: not installed"; continue; }
  in_window "$e" "$T/run" "$e" "$e" & jobs="$jobs $e:$!"
done
fail=0
for j in $jobs; do
  wait "${j#*:}" || fail=1
  echo "== ${j%:*}"
  grep -v '^SpiRegistry' "$T/${j%:*}/out"
done
[ $fail = 0 ] && echo "ALL OK"
exit $fail
