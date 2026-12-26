#!/bin/sh
# Run an app with its dev server, for hot reload: `npm run dev` in the app's directory, and a development
# build whose window shows it. Ends both when the window closes. A change of the Eider code needs a new run.
#
#   sh scripts/dev.sh <directory>
#
# ALLOY_DEV_URL: where the dev server listens (default http://localhost:5173/).
here=$(cd "$(dirname "$0")/.." && pwd -P)
[ -f "$1/package.json" ] || { echo "usage: scripts/dev.sh <directory with a package.json>" >&2; exit 2; }
app=$(cd "$1" && pwd -P)
sh "$here/scripts/app.sh" --dev "$app" || exit $?
export ALLOY_DEV_URL="${ALLOY_DEV_URL:-http://localhost:5173/}"
! curl -s -o /dev/null "$ALLOY_DEV_URL" || { echo "dev.sh: something else answers at $ALLOY_DEV_URL" >&2; exit 1; }
# In a process group of its own, so that npm's children end with it.
set -m
(cd "$app" && exec npm run dev) &
server=$!
set +m
trap 'kill -- -$server 2>/dev/null' EXIT
trap 'exit 130' INT TERM
i=0
until curl -s -o /dev/null "$ALLOY_DEV_URL"; do
  i=$((i + 1))
  [ $i -lt 100 ] && kill -0 $server 2>/dev/null || { echo "dev.sh: no dev server at $ALLOY_DEV_URL" >&2; exit 1; }
  sleep 0.2
done
"$here/target/$(basename "$app")"
