#!/bin/sh
# The `alloy` command (tool/) of this checkout, built first when its sources have changed: sh scripts/alloy.sh build examples/hello
here=$(cd "$(dirname "$0")/.." && pwd -P)
if [ ! -x "$here/target/alloy" ] || [ -n "$(find "$here/tool" -name '*.ei' -newer "$here/target/alloy")" ]; then
  (. "$here/scripts/env.sh"; mkdir -p "$here/target" && ei build "$here/tool/main.ei" -o "$here/target/alloy.new" > "$here/target/alloy.log" 2>&1 && mv "$here/target/alloy.new" "$here/target/alloy") || { cat "$here/target/alloy.log" >&2; exit 1; }
fi
exec "$here/target/alloy" "$@"
