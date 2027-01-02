#!/bin/sh
# Every template, which is also the test of each framework: makes an app with `alloy new`, adds tests/templates/live to it, and runs the tests that come with it, for which
# `alloy test` checks its types, builds it and opens its window. Then what a type error does, and `alloy dev`, with React.
#
#   sh scripts/templates.sh               all of them
#   sh scripts/templates.sh react vue     only these
#   sh scripts/templates.sh typescript    React's with its commands in TypeScript (tests/templates/backend)
#
# Needs Node and npm, and what scripts/window.sh needs. ALLOY_JOBS: how many at a time (default 4).
here=$(cd "$(dirname "$0")/.." && pwd -P)
. "$here/scripts/window.sh"
all=${*:-html react vue solid svelte preact lit typescript}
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
typescript() {
  at=$T; [ -z "$exe" ] || at=$(cygpath -ml "$T") # for what stands in files
  app=$at/new-typescript out=${ALLOY_OUT:-$at/new-typescript/target}
  sh "$here/scripts/alloy.sh" new react "$app" --typescript &&
  sed 's/^    app.run()$/    app.grant("main", List["greet", "when", "nothing", "echo", "older", "refused", "wait", "stopped", "keep", "granted", "outside", "program", "pid", "end", "crash", "toString", "made", "tell", "count", "letters", "turned", "broken", "told", "chosen", "able", "context", "pick", "folder", "question", "second", "looks", "away", "release", "copy", "remind", "enough", "browse", "icon", "has"])\n    app.run()/' "$app/main.ei" > "$T/ts.ei" && cat "$T/ts.ei" > "$app/main.ei" &&
  cp "$here/tests/templates/backend/main.ts" "$app/backend/" && cp "$here/tests/templates/backend/types.ts" "$app/src/" && mkdir -p "$app/public" && cp "$here"/tests/templates/backend/second.* "$app/public/" && mkdir "$T/chosen" && printf "of a" > "$T/chosen/a.txt" && sed "s#GRANTED#$at/granted#; s#CHOSEN#$at/chosen#g" "$here/tests/templates/backend/backend.test.js" > "$app/tests/backend.test.js" &&
  sed -i.old "s#^backend = .*#&\\nbackend_allow = \"write:$at/granted\"#" "$app/alloy.toml" &&
  ALLOY_TRACE=1 sh "$here/scripts/alloy.sh" test "$app" || return 1
  for step in add ask; do grep -q "^alloy:   $step: [0-9.]* ms" "$out/new-typescript.build/test.log" || { echo "ALLOY_TRACE does not have the step $step"; return 1; }; done
  # `backend.test.js` ran last of the two, and its last report is that of a command which has thrown.
  log=$(find "$out/new-typescript.build/test.home" -name reports.log)
  line=$(grep -n 'crash: ' "$app/backend/main.ts" | cut -d: -f1)
  sh "$here/scripts/alloy.sh" crash "$app" --all --log="$log" > "$T/crash.txt" && cat "$T/crash.txt"
  grep -q "^  backend/main.ts:$line\$" "$T/crash.txt" && grep -q "backend_allow = \"read:<path>\"" "$T/crash.txt" && grep -q "^It came from the command \"crash\" of the backend" "$T/crash.txt" || { echo "alloy crash does not say where"; return 1; }
  # An app that comes from Electron. Its test encrypts the README and decrypts it again.
  port=$here/examples/encrypt0r
  mkdir -p "$port/target" && rm -f "$port/target/README.md" && sh "$here/scripts/alloy.sh" test "$port" && cmp "$port/README.md" "$port/target/README.md" || return 1
  [ "$(uname)" = Darwin ] || return 0
  # With the signature that it has in an app, bao may make machine code: a function that runs often needs it.
  sh "$here/scripts/alloy.sh" package app "$app" || return 1
  echo 'let n = 0; const f = (x) => (x * 31 + 7) % 1000003; for (let i = 0; i < 3e7; i++) n = f(n + i); console.log("counted", n > 0)' > "$T/hot.js"
  codesign -d --entitlements - "$out/new-typescript.app/Contents/MacOS/bao"
  codesign --verify --deep --strict "$out/new-typescript.app" && [ "$("$out/new-typescript.app/Contents/MacOS/bao" "$T/hot.js")" = "counted true" ]
}
build() { [ "$1" != typescript ] || { typescript > "$T/$1.log" 2>&1 && echo "ok   typescript" || { cat "$T/$1.log"; echo "FAIL typescript"; return 1; }; return; }; { sh "$here/scripts/alloy.sh" new "$1" "$T/new-$1" && live "$1" && sh "$here/scripts/alloy.sh" test "$T/new-$1"; } > "$T/$1.log" 2>&1 && echo "ok   $1" || { cat "$T/$1.log"; echo "FAIL $1"; return 1; }; }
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
