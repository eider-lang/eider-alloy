#!/bin/sh
# The `alloy` command (tool/) of this checkout, built first when its sources have changed: sh scripts/alloy.sh build examples/hello
here=$(cd "$(dirname "$0")/.." && pwd -P)
tool=$here/tool
if command -v cygpath > /dev/null; then # Windows: git may have written its link, tool/patch.ei, as a text
  tool=$here/target/tool
  mkdir -p "$tool"
  for f in "$here"/tool/*.ei "$here/tool/eider.toml"; do [ ! -f "$f" ] || cmp -s "$f" "$tool/${f##*/}" || cp "$f" "$tool/"; done
  cp "$here/patch.ei" "$tool/patch.ei"
  export ALLOY_HOME=$(cygpath -m "$here")
fi
if [ ! -x "$here/target/alloy" ] || [ -n "$(find "$here/tool" -name '*.ei' -newer "$here/target/alloy")" ]; then
  (. "$here/scripts/env.sh"; mkdir -p "$here/target" && ei build "$tool/main.ei" -o "$here/target/alloy.$$" > "$here/target/alloy.log" 2>&1 && mv "$here/target/alloy.$$" "$here/target/alloy") || { cat "$here/target/alloy.log" >&2; exit 1; }
fi
exec "$here/target/alloy" "$@"
