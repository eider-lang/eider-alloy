# Sourced by scripts/smoke.sh and scripts/web.sh, with `T` set to a new directory: run a program in a
# real window on a display of its own.
#
# WebKit's own sandbox needs user namespaces: ALLOY_NO_WEBKIT_SANDBOX=1 turns it off where a
# container has none. That is for these tests only, whose pages are ours.
#
# On Windows the display is a desktop that nobody sees, with a clipboard of its own (tests/windows/desk.c), which also is the user.
engines="webkitgtk-6.0 webkit2gtk-4.1" exe=
if command -v cygpath > /dev/null; then
  engines=webview2 exe=.exe
  here=$(cygpath -m "$here") T=$(cygpath -ml "$T") # not RUNNER~1
  export ALLOY_OUT="$here/target"
  mkdir -p "$here/target"
  for p in desk serve; do
    [ "$here/target/$p.exe" -nt "$here/tests/windows/$p.c" ] || ${CC:-clang} -O1 "$here/tests/windows/$p.c" -o "$here/target/$p.exe" -lgdi32 -luser32 -lws2_32 || exit 2
  done
  sh "$here/scripts/alloy.sh" version > /dev/null || exit 1
  has_engine() { [ "$1" = webview2 ]; }
  in_window() {
    d=$T/$1
    mkdir -p "$d/did" "$d/home"
    [ -z "$ALLOY_WM" ] || export DESK_USER="$d/did" ALLOY_TEST_DESKTOP="$d/did"
    set -- "$1" "$2" "$3" "$4" "${WINDOW_HOME:-$d/home}"
    case $(head -c 2 "$2$exe" 2> /dev/null || head -c 2 "$2") in "#!") shell=$(cygpath -m "$(command -v sh)") ;; *) shell= ;; esac
    ${DESK_SHARED:-env DESK_STATION=1} APPDATA=$5/config LOCALAPPDATA=$5/local ALLOY_CONSOLE=1 ALLOY_ENGINE=$3 ALLOY_ENGINE_LOG=1 \
      "$here/target/desk.exe" 80 ${shell:+"$shell"} "$2" > "$d/out" 2> "$d/err"
    code=$?
    if [ $code != 0 ] || grep -q '^FAIL' "$d/out" || ! grep -q '^ok ' "$d/out" || ! grep -q '^ended' "$d/out" || ! grep -q "^alloy: engine $4: used" "$d/err"; then
      grep -E "^alloy|^desk|CONSOLE" "$d/err" | tail -20 >> "$d/out"
      echo "FAIL $1 (exit $code)" >> "$d/out"
      return 1
    fi
  }
  return 0
fi
if [ "$(uname)" = Darwin ]; then # a .app, started as the Finder does it. The smoke test has a script of its own there (tests/macos/smoke.sh).
  engines=wkwebview
  export ALLOY_OUT="$here/target"
  sh "$here/scripts/alloy.sh" version > /dev/null || exit 1
  has_engine() { [ "$1" = wkwebview ]; }
  in_window() {
    d=$T/$1
    mkdir -p "$d/home"; : > "$d/out"; : > "$d/err"
    open -n -W --env HOME="$d/home" --stdout "$d/out" --stderr "$d/err" "${2%/Contents/MacOS/*}" & o=$!
    ( sleep 60; pkill -f "$2"; echo "alloy: ended after a minute" >> "$d/err" ) & w=$!
    wait $o
    while pgrep -f "$2" > /dev/null && kill -0 $w 2> /dev/null; do sleep 0.2; done # one that has started again
    kill $w 2> /dev/null; wait $w 2> /dev/null
    grep -q '^ended$' "$d/out"
  }
  return 0
fi
command -v Xvfb >/dev/null && command -v dbus-run-session >/dev/null || { echo "$(basename "$0"): needs Xvfb and dbus-run-session" >&2; exit 2; }
[ -z "$ALLOY_NO_WEBKIT_SANDBOX" ] || export WEBKIT_DISABLE_SANDBOX_THIS_IS_DANGEROUS=1

# Where `alloy build` puts the programs of these tests.
export ALLOY_OUT="$here/target"
export EIDER_HOME="${EIDER_HOME:-$HOME/.eider}" # the runs have a HOME of their own
sh "$here/scripts/alloy.sh" version > /dev/null || exit 1 # built once, before several want it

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
    w=$(xdotool search --onlyvisible --name '^Second$' | tail -1) m=$(xdotool search --onlyvisible --name '^Smoke$' | tail -1)
    set -- "$1" $(place)
    x0=$2 y0=$3 did=done
    case $what in
      drag)
        xdotool mousemove $((x0 + 200)) $((y0 + 20)) sleep 0.2 mousedown 1 sleep 0.2 mousemove_relative 30 20 sleep 0.2 mousemove_relative 30 20 sleep 0.2 mouseup 1 sleep 0.3
        set -- "$1" $(place)
        [ "$2 $3" = "$((x0 + 60)) $((y0 + 40))" ] && did="moved" || did="from $x0 $y0 to $2 $3" ;;
      edge)
        xdotool mousemove $((x0 + 398)) $((y0 + 298)) sleep 0.2 mousedown 1 sleep 0.2 mousemove_relative 20 15 sleep 0.2 mousemove_relative 20 15 sleep 0.2 mouseup 1 sleep 0.3 ;;
      double) # what the system has above the page, and a shadow below it, are of a size that only it knows
        h=$(xdotool getwindowgeometry "$w" | sed -n 's/.*Geometry: [0-9]*x//p')
        xdotool windowactivate "$w" sleep 0.3 mousemove $((x0 + 200)) $((y0 + h - 345)) sleep 0.2 click --repeat 2 --delay 80 1 sleep 0.5 ;;
      above) did=$(xprop -id "$w" _NET_WM_STATE | grep -q ABOVE && echo above || xprop -id "$w" _NET_WM_STATE) ;;
      through) did=$(python3 "$here/tests/smoke/drag.py" pixel $((x0 + 200)) $((y0 + 200))) ;;
      click*) set -- "$1" $(w=$m place); xdotool mousemove $(($2 + 40)) $(($3 + 400)) sleep 0.2 click 1 sleep 0.4 ;;
      carry)
        set -- "$1" $(w=$m place)
        xdotool mousemove $(($2 + 200)) $(($3 + 200)) sleep 0.2 mousedown 1 sleep 0.2
        for i in 1 2 3 4 5 6 7 8 9 10 11 12; do xdotool mousemove_relative 15 8 sleep 0.08; done
        xdotool sleep 0.4 mouseup 1 sleep 0.3 ;;
      image-elsewhere) did=$(timeout 3 xclip -selection clipboard -o -t image/png | od -An -tx1 | tr -d ' \n') ;;
      place) mkdir "$1/files"; echo one > "$1/files/one.txt"; echo two > "$1/files/two.dat"; did=$1/files ;;
      open) xdotool key shift sleep 0.5 key ctrl+o ;;
      pick) xdotool sleep 2 key Down sleep 0.3 key Return ;;
      enter*) xdotool sleep 1.5 key Return ;;
      escape*) xdotool sleep 1.5 key Escape ;;
      paste) xdotool sleep 0.3 key ctrl+a sleep 0.1 key ctrl+v sleep 0.3 ;;
      paste-elsewhere) did=$(timeout 3 xclip -selection clipboard -o -t UTF8_STRING) ;;
      copy-elsewhere) printf 'from elsewhere' | xclip -selection clipboard -i ;;
      drop)
        python3 "$here/tests/smoke/drag.py" "$1/files/one.txt" & sleep 1.5
        xdotool mousemove 980 720 sleep 0.2 mousedown 1 sleep 0.2
        for i in 1 2 3 4 5 6 7 8 9 10; do xdotool mousemove $((980 - i * 60)) $((720 - i * 32)) sleep 0.08; done
        xdotool sleep 0.4 mouseup 1 sleep 0.3 ;;
      point) xdotool mousemove 300 300 sleep 0.2 mousemove_relative 5 5 sleep 0.2 ;;
      first) xdotool sleep 0.7 mousemove_relative 30 20 sleep 0.3 click 1 ;;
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
  Xvfb :$(sh -c 'echo $((40100 + $$ % 19000))') -displayfd 3 -screen 0 1024x768x24 3> "$d/display" 2> "$d/xvfb.log" &
  x=$!
  for i in 1 2 3 4 5 6 7 8 9 10; do [ -s "$d/display" ] && break; sleep 0.5; done
  if [ -s "$d/display" ]; then
    if [ -n "$ALLOY_WM" ]; then
      mkdir "$d/did"
      (export DISPLAY=:$(cat "$d/display"); user "$d") 2> "$d/user.log" & u=$!
      export ALLOY_TEST_DESKTOP="$d/did"
    fi
    HOME=$d/home ALLOY_CONSOLE=1 ALLOY_ENGINE=$3 ALLOY_ENGINE_LOG=1 DISPLAY=:$(cat "$d/display") GDK_BACKEND=x11 XDG_RUNTIME_DIR=$d \
      timeout 80 dbus-run-session -- sh -c '[ -z "$ALLOY_WM" ] || { $ALLOY_WM > "$XDG_RUNTIME_DIR/wm.log" 2>&1 & sleep 2; }; "$0"; code=$?; kill $! 2>/dev/null; exit $code' "$2" > "$d/out" 2> "$d/err"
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
