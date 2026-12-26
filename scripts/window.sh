# Sourced by scripts/smoke.sh and scripts/web.sh, with `T` set to a new directory: run a program in a
# real window on a display of its own.
#
# WebKit's own sandbox needs user namespaces: ALLOY_NO_WEBKIT_SANDBOX=1 turns it off where a
# container has none. That is for these tests only, whose pages are ours.
command -v Xvfb >/dev/null && command -v dbus-run-session >/dev/null || { echo "$(basename "$0"): needs Xvfb and dbus-run-session" >&2; exit 2; }
[ -z "$ALLOY_NO_WEBKIT_SANDBOX" ] || export WEBKIT_DISABLE_SANDBOX_THIS_IS_DANGEROUS=1

# ALLOY_WM="mutter --x11" starts a window manager too, and then tests what needs one (scripts/desktop.sh).

# has_engine <name>: whether this system has its library. In /sbin, which a user's PATH may lack.
has_engine() { PATH=$PATH:/usr/sbin:/sbin ldconfig -p | grep -q "lib$1\.so\."; }

# user <directory of the run>: does what the app asks for in the file did/do, with a real pointer and keyboard (xdotool).
user() {
  place() { xdotool getwindowgeometry "$w" | sed -n 's/.*Position: \([-0-9]*\),\([-0-9]*\).*/\1 \2/p'; }
  last=
  while sleep 0.1; do
    what=$(cat "$1/did/do" 2>/dev/null)
    [ "$what" != "$last" ] || continue
    last=$what
    w=$(xdotool search --onlyvisible --name '^Second$' | tail -1)
    set -- "$1" $(place)
    x0=$2 y0=$3 did=done
    case $what in
      drag)
        xdotool mousemove $((x0 + 200)) $((y0 + 20)) sleep 0.2 mousedown 1 sleep 0.2 mousemove_relative 30 20 sleep 0.2 mousemove_relative 30 20 sleep 0.2 mouseup 1 sleep 0.3
        set -- "$1" $(place)
        [ "$2 $3" = "$((x0 + 60)) $((y0 + 40))" ] && did="moved" || did="from $x0 $y0 to $2 $3" ;;
      # The first key makes the window manager look at the keyboard anew, and is lost to it.
      close*) xdotool key shift sleep 0.5 windowactivate "$w" sleep 0.5 key alt+F4 sleep 0.2 ;;
    esac
    echo "$did" > "$1/did/$what"
  done
}

# in_window <name of the run> <program> <ALLOY_ENGINE, or "" to let the host choose> <the engine it must use>
# The program must print `ok ...` lines, none with FAIL, and `ended`. All it prints is in $T/<name>/out.
in_window() {
  d=$T/$1
  mkdir -m 700 "$d" "$d/home"
  u=
  Xvfb -displayfd 3 -screen 0 1024x768x24 3> "$d/display" 2> "$d/xvfb.log" &
  x=$!
  for i in 1 2 3 4 5 6 7 8 9 10; do [ -s "$d/display" ] && break; sleep 0.5; done
  if [ -s "$d/display" ]; then
    if [ -n "$ALLOY_WM" ]; then
      mkdir "$d/did"
      (export DISPLAY=:$(cat "$d/display"); user "$d") 2> "$d/user.log" & u=$!
      export ALLOY_TEST_DESKTOP="$d/did"
    fi
    HOME=$d/home ALLOY_CONSOLE=1 ALLOY_ENGINE=$3 ALLOY_ENGINE_LOG=1 DISPLAY=:$(cat "$d/display") GDK_BACKEND=x11 XDG_RUNTIME_DIR=$d \
      timeout 40 dbus-run-session -- sh -c '[ -z "$ALLOY_WM" ] || { $ALLOY_WM > "$XDG_RUNTIME_DIR/wm.log" 2>&1 & sleep 2; }; "$0"; code=$?; kill $! 2>/dev/null; exit $code' "$2" > "$d/out" 2> "$d/err"
    code=$?
  else
    cp "$d/xvfb.log" "$d/err"; : > "$d/out"; code=2
  fi
  kill "$x" $u 2>/dev/null
  if [ $code != 0 ] || grep -q '^FAIL' "$d/out" || ! grep -q '^ok ' "$d/out" || ! grep -q '^ended$' "$d/out" || ! grep -q "^alloy: engine $4: used" "$d/err"; then
    grep -E "^alloy|CONSOLE|error while" "$d/err" | tail -20 >> "$d/out"
    echo "FAIL $1 (exit $code)" >> "$d/out"
    return 1
  fi
}
