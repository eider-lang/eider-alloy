#!/bin/sh
# Install the `alloy` command for this user: a release of Alloy in ~/.local/share/alloy/<version>, built here, and a link to it in
# ~/.local/bin.
#
#   curl -fsSL https://raw.githubusercontent.com/eider-lang/eider-alloy/main/install.sh | sh
#   sh install.sh 0.10.3       that version, not the newest
#   sh install.sh --here       from this checkout, as it is
#
# Needs Eider 0.11 and clang; afterwards `alloy doctor` says what else is missing. To remove it, delete those two.
set -eu
die() { echo "install.sh: $*" >&2; exit 1; }
repo=https://github.com/eider-lang/eider-alloy
data=${XDG_DATA_HOME:-$HOME/.local/share}/alloy
bin=${ALLOY_BIN:-$HOME/.local/bin}
[ "$(uname)" != Darwin ] || [ "$(sysctl -n hw.optional.arm64 2> /dev/null)" = 1 ] || die "on macOS, Alloy is for Apple silicon only"
command -v eider > /dev/null || die "needs Eider: https://github.com/eider-lang/eider-lang#get-started"
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
if [ "${1:-}" = --here ]; then
  from=$(cd "$(dirname "$0")" && pwd -P)
  (cd "$from" && git ls-files -co --exclude-standard | while read -r f; do [ ! -f "$f" ] || echo "$f"; done | tar -cf - -T -) | tar -xf - -C "$work"
  [ -f "$work/VERSION" ] || die "git cannot list the files of $from"
  v=$(cat "$work/VERSION")
else
  v=${1:-$(curl -fsSLI -o /dev/null -w '%{url_effective}' "$repo/releases/latest" | sed 's|.*/v||')}
  case $v in [0-9]*.[0-9]*.[0-9]*) ;; *) die "cannot tell the version: $v" ;; esac
  curl -fsSL "$repo/archive/refs/tags/v$v.tar.gz" | tar -xzf - -C "$work" --strip-components 1 || die "there is no version $v"
fi
# Windows: git writes a link as a text, and tar may do so too.
windows=; ! command -v cygpath > /dev/null || windows=1
[ -z "$windows" ] || { rm -f "$work/tool/patch.ei"; cp "$work/patch.ei" "$work/tool/patch.ei"; }
mkdir -p "$work/bin"
(cd "$work" && eider eiderc build tool/main.ei -o bin/alloy) > "$work/log" 2>&1 || { cat "$work/log" >&2; die "the command does not build"; }
rm "$work/log"
[ "$(ALLOY_HOME=$work "$work/bin/alloy" version)" = "alloy $v" ] || die "the command that was built does not run"
mkdir -p "$data" "$bin"
rm -rf "$data/$v.old"
[ ! -e "$data/$v" ] || mv "$data/$v" "$data/$v.old"
mv "$work" "$data/$v" && mkdir "$work"
chmod 755 "$data/$v"
rm -rf "$data/$v.old"
if [ -n "$windows" ]; then # for cmd and PowerShell, and for a shell like this one
  printf '@"%s" %%*\r\n' "$(cygpath -w "$data/$v/bin/alloy.exe")" > "$bin/alloy.cmd"
  printf '#!/bin/sh\nexec "%s" "$@"\n' "$data/$v/bin/alloy.exe" > "$bin/alloy"
  chmod 755 "$bin/alloy"
else
  ln -sfn "$data/$v/bin/alloy" "$bin/alloy"
fi
echo "installed alloy $v: $bin/alloy"
case :$PATH: in *":$bin:"*) ;; *) echo "$bin is not in your PATH" ;; esac
