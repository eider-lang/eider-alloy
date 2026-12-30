#!/bin/sh
# Every template, which is also the test of each framework: makes an app with `alloy new`, adds tests/templates/live to it, and runs the tests that come with it, for which
# `alloy test` checks its types, builds it and opens its window. Then what a type error does, and `alloy dev`, with React.
#
#   sh scripts/templates.sh               all of them
#   sh scripts/templates.sh react vue     only these
#
# Needs Node and npm, and what scripts/window.sh needs. ALLOY_JOBS: how many at a time (default 4).
here=$(cd "$(dirname "$0")/.." && pwd -P)
all=${*:-html react vue solid svelte preact lit}
. "$here/scripts/window.sh"
have=
for e in $engines; do has_engine "$e" && have="$have $e"; done
engines=$have
T=$(mktemp -d)
trap 'rm -rf "$T"' EXIT
. "$here/scripts/env.sh"
node "$here/tests/templates/command.mjs" || exit 1

jobs= count=0 fail=0
finish() { for j in $jobs; do wait "$j" || fail=1; done; jobs= count=0; }
start() { "$@" & jobs="$jobs $!"; count=$((count + 1)); [ $count -lt "${ALLOY_JOBS:-4}" ] || finish; }

live() { # beside the template's own page, a component that uses the helpers for streams and events too
  [ "$1" != html ] || return 0
  helper=$(sed -n 's/.*helpers in `\(.*\)` rather.*/\1/p' "$T/new-$1/AGENTS.md")
  [ -f "$T/new-$1/$helper" ] || { echo "AGENTS.md names no helper that is there: $helper"; return 1; }
  cp "$here"/tests/templates/live/main.ei "$T/new-$1/" && cp "$here/tests/templates/live/live.test.js" "$T/new-$1/tests/" || return 1
  for f in "$here/tests/templates/live/$1".ts* "$here"/tests/templates/live/*."$1"; do [ ! -f "$f" ] || cp "$f" "$T/new-$1/src/" || return 1; done
  part=$(cd "$here/tests/templates/live" && ls "$1".ts*)
  sed "s#</body>#<script type=\"module\" src=\"/src/$part\"></script></body>#" "$T/new-$1/index.html" > "$T/$1.html" && cat "$T/$1.html" > "$T/new-$1/index.html"
}
build() { { sh "$here/scripts/alloy.sh" new "$1" "$T/new-$1" && live "$1" && sh "$here/scripts/alloy.sh" test "$T/new-$1"; } > "$T/$1.log" 2>&1 && echo "ok   $1" || { cat "$T/$1.log"; echo "FAIL $1"; return 1; }; }
mismatch() { # a page that disagrees with its backend must not build: app, what to change in main.ei, how tsc says it
  app=$T/new-react
  cp "$app/main.ei" "$T/keep.ei"
  sed "$1" "$T/keep.ei" > "$app/main.ei"
  if sh "$here/scripts/alloy.sh" build "$app" > "$T/mismatch.log" 2>&1; then echo "FAIL a page built although $3"; return 1; fi
  cat "$T/keep.ei" > "$app/main.ei"
  if grep -q "$2" "$T/mismatch.log"; then echo "ok   no build when $3"; else cat "$T/mismatch.log"; echo "FAIL not the expected error when $3"; return 1; fi
}
# Before Eider 0.10.8, eider-pkg runs at the same time break each other (eider-lang#301): one build at a time.
[ "$(printf '%s\n' 0.10.8 "$theirs" | sort -V | head -1)" = 0.10.8 ] || ALLOY_JOBS=1
for a in $all; do start build "$a"; done; finish
[ $fail = 0 ] || exit 1

case " $all " in *" react "*)
  mismatch 's/"greet"/"welcome"/' 'error TS2345' 'a command has another name' &&
  mismatch 's/|name: String|/|name: List[String]|/' 'error TS2345' 'an argument has another type' || fail=1
  # with a command `done`, by which the page ends the app
  app=$T/new-react
  sed 's/uses threads/uses io, threads/; s/^    app.run()$/    app.command("done", |report: String| -> Result[String, String] {\n        print(report)\n        alloy.quit()\n        Ok(report)\n    })\n    app.run()\n    print("ended")/' "$app/main.ei" > "$T/main.ei" && cat "$T/main.ei" > "$app/main.ei"
  cp "$here/tests/templates/check.js" "$app/src/"
  sed 's#</body>#<script type="module" src="/src/check.js"></script></body>#' "$app/index.html" > "$T/index.html" && cat "$T/index.html" > "$app/index.html"
  e=${engines# } e=${e%% *}
  printf '#!/bin/sh\nexec sh "%s/scripts/alloy.sh" dev "%s"\n' "$here" "$app" > "$T/dev-run"
  chmod +x "$T/dev-run"
  if in_window dev "$T/dev-run" "$e" "$e" && ! curl -s -o /dev/null http://localhost:5173/; then echo "ok   alloy dev, which ends its server"
  else cat "$T/dev/out" 2>/dev/null; echo "FAIL alloy dev"; fail=1; fi ;;
esac
[ $fail = 0 ] && echo "ALL OK"
exit $fail
