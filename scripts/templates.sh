#!/bin/sh
# Every template: makes an app with `alloy new`, checks its types and builds it, and uses it in a real
# window with each installed engine (tests/templates/check.js). Then one of them through `alloy dev`.
#
#   sh scripts/templates.sh               all of them
#   sh scripts/templates.sh react vue     only these
#
# Needs Node and npm, and what scripts/window.sh needs. ALLOY_JOBS: how many at a time (default 4).
here=$(cd "$(dirname "$0")/.." && pwd -P)
all=${*:-html react vue solid svelte preact lit}
. "$here/scripts/window.sh"
engines=
for e in webkitgtk-6.0 webkit2gtk-4.1; do has_engine "$e" && engines="$engines $e"; done
T=$(mktemp -d)
trap 'rm -rf "$T"' EXIT
. "$here/scripts/env.sh"
node "$here/tests/templates/command.mjs" || exit 1

jobs= count=0 fail=0
finish() { for j in $jobs; do wait "$j" || fail=1; done; jobs= count=0; }
start() { "$@" & jobs="$jobs $!"; count=$((count + 1)); [ $count -lt "${ALLOY_JOBS:-4}" ] || finish; }

make() { # an app from the template, with the checks added to its page and the command `done` to its core
  app=$T/new-$1
  sh "$here/scripts/alloy.sh" new "$1" "$app" || return 1
  sh "$here/scripts/alloy.sh" test "$app" || return 1
  sed 's/uses threads/uses io, threads/; s/^    app.run()$/    app.command("done", |report: String| -> Result[String, String] {\n        print(report)\n        alloy.quit()\n        Ok(report)\n    })\n    app.run()\n    print("ended")/' "$app/main.ei" > "$T/$1.ei" && cat "$T/$1.ei" > "$app/main.ei"
  if [ "$1" = html ]; then page=$app/web; at=/check.js; cp "$here/tests/templates/check.js" "$page/"
  else page=$app; at=/src/check.js; cp "$here/tests/templates/check.js" "$app/src/"; fi
  sed "s#</body>#<script type=\"module\" src=\"$at\"></script></body>#" "$page/index.html" > "$T/$1.html" && cat "$T/$1.html" > "$page/index.html"
  sh "$here/scripts/alloy.sh" build "$app"
}
mismatch() { # a page that disagrees with its backend must not build: app, what to change in main.ei, how tsc says it
  app=$T/mismatch
  cp "$app/main.ei" "$T/keep.ei"
  sed "$1" "$T/keep.ei" > "$app/main.ei"
  if sh "$here/scripts/alloy.sh" build "$app" > "$T/mismatch.log" 2>&1; then echo "FAIL a page built although $3"; return 1; fi
  cat "$T/keep.ei" > "$app/main.ei"
  if grep -q "$2" "$T/mismatch.log"; then echo "ok   no build when $3"; else cat "$T/mismatch.log"; echo "FAIL not the expected error when $3"; return 1; fi
}
build() { make "$1" > "$T/$1.log" 2>&1 || { cat "$T/$1.log"; echo "FAIL $1: build"; return 1; }; }
use() { # app, engine
  in_window "$1-$2" "$here/target/new-$1" "$2" "$2"
  r=$?
  [ $r = 0 ] && echo "ok   $1 on $2 ($(grep -c '^ok ' "$T/$1-$2/out") checks)" || cat "$T/$1-$2/out"
  return $r
}
# Before Eider 0.10.8, eider-pkg runs at the same time break each other (eider-lang#301): one build at a time.
use_jobs=${ALLOY_JOBS:-4}
[ "$(printf '%s\n' 0.10.8 "$theirs" | sort -V | head -1)" = 0.10.8 ] || ALLOY_JOBS=1
for a in $all; do start build "$a"; done; finish
ALLOY_JOBS=$use_jobs
[ $fail = 0 ] || exit 1
for a in $all; do for e in $engines; do start use "$a" "$e"; done; done; finish

case " $all " in *" react "*)
  sh "$here/scripts/alloy.sh" new react "$T/mismatch" > "$T/new.log" && {
    mismatch 's/"greet"/"welcome"/' 'error TS2345' 'a command has another name' &&
    mismatch 's/|name: String|/|name: List[String]|/' 'error TS2345' 'an argument has another type'
  } || fail=1 ;;
esac

for a in $all; do
  [ "$a" != html ] || continue
  e=${engines# } e=${e%% *}
  printf '#!/bin/sh\nexec sh "%s/scripts/alloy.sh" dev "%s"\n' "$here" "$T/new-$a" > "$T/dev-run"
  chmod +x "$T/dev-run"
  if in_window dev "$T/dev-run" "$e" "$e" && ! curl -s -o /dev/null http://localhost:5173/; then echo "ok   $a through alloy dev, which ends its server"
  else cat "$T/dev/out" 2>/dev/null; echo "FAIL $a through alloy dev"; fail=1; fi
  break
done
[ $fail = 0 ] && echo "ALL OK"
exit $fail
