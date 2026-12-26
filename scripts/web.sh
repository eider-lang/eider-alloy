#!/bin/sh
# Web frameworks in Alloy: builds each app of tests/web/apps with the framework's own tools, puts it into
# an Alloy program, and uses it in a real window with each installed engine (tests/web/check.js). Then
# hot reload: a development build shows a Vite dev server, a source file changes, and the page has to follow
# without loading again.
#
#   sh scripts/web.sh                all of them
#   sh scripts/web.sh react vue      only these
#
# Needs Node and npm, and what scripts/window.sh needs. ALLOY_JOBS: how many at a time (default 4).
here=$(cd "$(dirname "$0")/.." && pwd -P)
web=$here/tests/web
all=${*:-html react vue solid svelte preact lit angular}
engines=
for e in webkitgtk-6.0 webkit2gtk-4.1; do pkg-config --exists "$e" && engines="$engines $e"; done
T=$(mktemp -d)
trap 'rm -rf "$T"' EXIT
. "$here/scripts/window.sh"
(cd "$web" && npm ci --no-audit --no-fund --loglevel error) > "$T/npm.log" 2>&1 || { cat "$T/npm.log"; exit 1; }

# As many jobs at a time as ALLOY_JOBS; `finish` waits for the rest.
jobs= count=0 fail=0
finish() { for j in $jobs; do wait "$j" || fail=1; done; jobs= count=0; }
start() { "$@" & jobs="$jobs $!"; count=$((count + 1)); [ $count -lt "${ALLOY_JOBS:-4}" ] || finish; }

program() { # name, [--dev]: the program web-<name>
  p=$here/target/web/web-$1
  printf '[package]\nname = "web"\nversion = "0.1.0"\neider = "0.10"\n\n[deps.alloy]\npath = "%s"\nuses = ["ffi", "threads"]\n' "$here" > "$p/eider.toml"
  cp "$web/main.ei" "$p/main.ei"
  sh "$here/scripts/app.sh" $2 "$p"
}
build() {
  p=$here/target/web/web-$1
  [ ! -d "$p/web" ] || find "$p/web" -type f -delete # what an earlier build wrote
  mkdir -p "$p/web"
  if [ "$1" = angular ]; then # with its own command, not Vite's
    (cd "$web/apps/angular" && npm ci --no-audit --no-fund --loglevel error && npx ng build --output-path "$p/angular") > "$T/$1.log" 2>&1 || { cat "$T/$1.log"; echo "FAIL $1: ng build"; return 1; }
    cp -r "$p/angular/browser/." "$web/apps/image.svg" "$p/web/"
  elif [ "$1" = html ]; then
    cp "$web"/apps/html/* "$web"/apps/*.css "$web"/apps/image.svg "$web/check.js" "$p/web/"
  else
    (cd "$web" && APP=$1 OUT=$p/web npx vite build) > "$T/$1.log" 2>&1 || { cat "$T/$1.log"; echo "FAIL $1: vite build"; return 1; }
  fi
  program "$1" > "$T/$1.log" 2>&1 || { cat "$T/$1.log"; echo "FAIL $1: build"; return 1; }
}
use() { # app, engine
  in_window "$1-$2" "$here/target/web-$1" "$2" "$2"
  r=$?
  [ $r = 0 ] && echo "ok   $1 on $2 ($(grep -c '^ok ' "$T/$1-$2/out") checks)" || cat "$T/$1-$2/out"
  return $r
}

# Before Eider 0.10.8, eider-pkg runs at the same time break each other (eider-lang#301): one build at a time.
. "$here/scripts/env.sh"
use_jobs=${ALLOY_JOBS:-4}
[ "$(printf '%s\n' 0.10.8 "$theirs" | sort -V | head -1)" = 0.10.8 ] || ALLOY_JOBS=1
for a in $all; do start build "$a"; done; finish
ALLOY_JOBS=$use_jobs
[ $fail = 0 ] || exit 1
for a in $all; do for e in $engines; do start use "$a" "$e"; done; done; finish

# Hot reload, on the first engine: it is the frameworks' and Vite's work, and Alloy has to let it through.
mkdir -p "$here/target/web/web-dev/web"
: > "$here/target/web/web-dev/web/index.html"
program dev --dev > "$T/dev.log" 2>&1 || { cat "$T/dev.log"; exit 1; }
hot() { # app, port
  src=$web/.dev/$1
  mkdir -p "$src"
  cp -r "$web/apps/$1/." "$src/$1"
  cp "$web"/apps/*.css "$web/apps/image.svg" "$web/hot.js" "$src/"
  sed "s#../../check.js#../hot.js#" "$src/$1"/main.js* > "$T/$1.main"
  cat "$T/$1.main" > "$(ls "$src/$1"/main.js*)"
  (cd "$web" && APP=$1 APP_ROOT=$src/$1 exec node node_modules/vite/bin/vite.js --host 127.0.0.1 --port "$2" --strictPort) > "$T/$1.vite" 2>&1 &
  server=$!
  for i in 1 2 3 4 5 6 7 8 9 10 11 12 13 14 15 16 17 18 19 20; do curl -s -o /dev/null "http://127.0.0.1:$2/" && break; sleep 0.25; done
  (
    for i in $(seq 100); do grep -q '^ready$' "$T/$1-hot/out" 2>/dev/null && break; sleep 0.1; done
    for f in "$src/$1"/App.*; do sed 's/Title A/Title B/' "$f" > "$T/$1.new" && cat "$T/$1.new" > "$f"; done
  ) &
  e=${engines# }
  ALLOY_DEV_URL=http://127.0.0.1:$2/ in_window "$1-hot" "$here/target/web-dev" "${e%% *}" "${e%% *}"
  r=$?
  kill "$server"
  [ $r = 0 ] && echo "ok   $1 hot reload" || { cat "$T/$1-hot/out" "$T/$1.vite"; }
  return $r
}
port=${ALLOY_PORT:-5180}
for a in $all; do
  case $a in html | lit | angular) continue ;; esac # the first two have none; Angular has a server of its own
  port=$((port + 1))
  start hot "$a" $port
done
finish
[ $fail = 0 ] && echo "ALL OK"
exit $fail
