#!/bin/sh
# Start an app from templates/: an Eider core with one command, and a page that calls it.
#
#   sh scripts/new.sh <framework> <directory>
#
# <framework>: html (no build step, no Node), react, vue, solid, svelte, preact or lit (Vite and TypeScript).
# The app is named after its directory and uses this checkout of Alloy. `alloy new` is to replace this script.
set -e
here=$(cd "$(dirname "$0")/.." && pwd -P)
die() { echo "new.sh: $*" >&2; exit 2; }
kind=$1 app=$2
[ -n "$app" ] || die "usage: scripts/new.sh <$(cd "$here/templates" && ls | grep -v base | tr '\n' '|' | sed 's/|$//')> <directory>"
[ "$kind" != base ] && [ -d "$here/templates/$kind" ] || die "no template for $kind"
name=$(basename "$app")
case $name in [!a-z]* | *[!a-z0-9_-]*) die "the name must begin with a-z and have only a-z, 0-9, - and _: $name" ;; esac
[ ! -e "$app" ] || [ -z "$(ls -A "$app")" ] || die "$app is not empty"
mkdir -p "$app"
cp -r "$here/templates/$kind/." "$app/"
cp "$here/templates/base/eider.toml" "$here/templates/base/main.ei" "$app/"
if [ "$kind" = html ]; then
  web=web
  cp "$here/templates/base/style.css" "$app/web/"
  printf 'target/\n' > "$app/.gitignore"
else
  web=dist
  cp "$here/templates/base/style.css" "$app/src/"
  mkdir "$app/src/alloy"
  cp "$here/js/alloy.d.ts" "$here/js/helpers/command.ts" "$here/js/helpers/$kind".* "$here/templates/base/commands.d.ts" "$app/src/alloy/"
  printf 'dist/\nnode_modules/\ntarget/\n' > "$app/.gitignore"
fi
package=$(printf '%s' "$name" | tr - _) # Eider allows no - in it
path=$(printf '%s' "$here" | sed 's/[&|\\]/\\&/g')
grep -rlE 'NAME|PACKAGE|ALLOY|WEBDIR' "$app" | while read -r f; do
  sed "s|WEBDIR|$web|g; s|PACKAGE|$package|g; s|NAME|$name|g; s|ALLOY|$path|g" "$f" > "$f.new" && mv "$f.new" "$f"
done
echo "made $app. Next:"
echo "  sh $here/scripts/app.sh $app && $here/target/$name"
[ "$kind" = html ] || echo "  sh $here/scripts/dev.sh $app     with hot reload"
