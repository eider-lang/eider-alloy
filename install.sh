#!/bin/sh
# Install the `alloy` command for this user: a release of Alloy in ~/.local/share/alloy/<version>, built here, and a link to it in
# ~/.local/bin.
#
#   curl -fsSL https://raw.githubusercontent.com/eider-lang/eider-alloy/main/install.sh | sh
#   .. | sh -s -- --deps       installs what is missing without asking: for scripts and agents
#   sh install.sh 0.10.3       that version, not the newest
#   sh install.sh --here       from this checkout, as it is
#
# What is missing it offers to install: Eider, with Eider's own installer, which checks its signature, into ~/.eider; and clang and the web engine
# with the system's package manager, which is the only thing that uses sudo. To remove Alloy, delete the two that are named above.
set -eu
die() { echo "install.sh: $*" >&2; exit 1; }
repo=https://github.com/eider-lang/eider-alloy
data=${XDG_DATA_HOME:-$HOME/.local/share}/alloy
bin=${ALLOY_BIN:-$HOME/.local/bin}
[ "$(uname)" != Darwin ] || [ "$(sysctl -n hw.optional.arm64 2> /dev/null)" = 1 ] || die "on macOS, Alloy is for Apple silicon only"
deps= here= v=
for a in "$@"; do
  case $a in
    --deps) deps=1 ;;
    --here) here=1 ;;
    [0-9]*.[0-9]*.[0-9]*) v=$a ;;
    *) die "unknown option $a: a version, --deps or --here" ;;
  esac
done
windows=; ! command -v cygpath > /dev/null || windows=1
# A person can answer when there is a terminal, also while the script itself comes in through a pipe. Yes counts for all that follows.
agreed() {
  [ -z "$deps" ] || return 0
  [ -z "${CI:-}" ] && [ -t 1 ] && (: < /dev/tty) 2> /dev/null || return 1
  printf 'install.sh: %s [y/N] ' "$1"
  read -r answer < /dev/tty || answer=
  case $answer in [yY]*) deps=1 ;; *) return 1 ;; esac
}
eider_home=${EIDER_HOME:-$HOME/.eider}
[ -z "$windows" ] || eider_home=$(cygpath -u "$eider_home")
find_eider() { command -v eider > /dev/null || { [ -x "$eider_home/bin/eider" ] || [ -x "$eider_home/bin/eider.exe" ]; } && PATH=$PATH:$eider_home/bin; }
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
if [ -n "$here" ]; then
  from=$(cd "$(dirname "$0")" && pwd -P)
  if git -C "$from" rev-parse > /dev/null 2>&1; then
    (cd "$from" && git ls-files -co --exclude-standard | while read -r f; do [ ! -f "$f" ] || echo "$f"; done | tar -cf - -T -) | tar -xf - -C "$work"
  else (cd "$from" && tar -cf - .) | tar -xf - -C "$work"; fi # an archive of it, or no git yet
  [ -f "$work/VERSION" ] || die "git cannot list the files of $from"
  v=$(cat "$work/VERSION")
else
  v=${v:-$(curl -fsSLI -o /dev/null -w '%{url_effective}' "$repo/releases/latest" | sed 's|.*/v||')}
  case $v in [0-9]*.[0-9]*.[0-9]*) ;; *) die "cannot tell the version: $v" ;; esac
  curl -fsSL "$repo/archive/refs/tags/v$v.tar.gz" | tar -xzf - -C "$work" --strip-components 1 || die "there is no version $v"
fi
series=$(sed -n 's/^eider = "\(.*\)"$/\1/p' "$work/eider.toml" | head -1)
if ! find_eider; then
  echo "install.sh: Alloy needs Eider, the language of an app's core, and it is not here."
  [ -z "$windows" ] || die "install it in PowerShell, then run this again:
  irm https://github.com/eider-lang/eider-lang/releases/latest/download/install.ps1 -OutFile install.ps1
  powershell -ExecutionPolicy Bypass -File install.ps1 -ToolchainVersion $series"
  agreed "install Eider into $eider_home, and what else is missing?" || die "to install what is missing as well:
  curl -fsSL https://raw.githubusercontent.com/eider-lang/eider-alloy/main/install.sh | sh -s -- --deps
or Eider by itself: mise use -g github:eider-lang/eider-lang, or https://github.com/eider-lang/eider-lang#get-started"
  curl -fsSL -o "$work/eider.sh" https://github.com/eider-lang/eider-lang/releases/latest/download/install.sh || die "Eider's installer cannot be downloaded"
  sh "$work/eider.sh" --toolchain-version "$series" --deps < /dev/null || die "Eider cannot be installed"
  rm "$work/eider.sh"
  find_eider || die "Eider's installer has left no eider in $eider_home/bin"
fi
# With an Eider of yours, from mise for instance, a compiler for C may still be missing.
if [ "$(uname)" = Darwin ]; then xcode-select -p > /dev/null 2>&1 || die "Apple's command line tools are missing. Get them, then run this again: xcode-select --install"
elif [ -z "$windows" ] && ! command -v clang > /dev/null; then
  sudo=; [ "$(id -u)" = 0 ] || sudo="sudo "
  get=
  for pm in "apt-get install -y" "dnf install -y" "pacman -S --needed --noconfirm" "zypper --non-interactive install"; do
    ! command -v "${pm%% *}" > /dev/null || { get="$sudo$pm clang lld"; break; }
  done
  echo "install.sh: clang is missing, which builds programs."
  [ -n "$get" ] || die "install clang and lld with your system's package manager"
  agreed "run $get?" || die "install it, then run this again, or all of it with --deps: $get"
  case $get in *apt-get*) ${sudo}apt-get update -q > /dev/null || true ;; esac
  $get < /dev/null || die "that did not work: $get"
fi
# Yours may have only another version of the language.
(cd "$work" && eider toolchain show --json 2> /dev/null | grep -q '"path":') || eider toolchain install "$series" || die "Eider $series cannot be installed: eider toolchain install $series"
rm -f "$work/tool/patch.ei"; cp "$work/patch.ei" "$work/tool/patch.ei" # the command uses it too; before 0.12.0 it was a link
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
  printf '@setlocal\r\n@set "PATH=%%PATH%%;%s;%s"\r\n@"%s" %%*\r\n' "$(cygpath -w "$eider_home/bin")" "$(cygpath -w "$eider_home/llvm-mingw/bin")" "$(cygpath -w "$data/$v/bin/alloy.exe")" > "$bin/alloy.cmd"
fi
# Not a link: Eider, and on Windows its clang, are found also when they are not in the PATH. Yours come first.
rm -f "$bin/alloy"
printf '#!/bin/sh\nPATH=$PATH:"%s"\nexport PATH\nexec "%s" "$@"\n' "$eider_home/bin${windows:+:$eider_home/llvm-mingw/bin}" "$data/$v/bin/alloy${windows:+.exe}" > "$bin/alloy"
chmod 755 "$bin/alloy"
echo "installed alloy $v: $bin/alloy"
if ! "$bin/alloy" doctor > "$work/doctor"; then
  echo "It needs more to build and show apps:"
  grep "^MISS" "$work/doctor"
  if agreed "install that now?"; then "$bin/alloy" doctor --install || die "that did not work: alloy doctor says what is missing"; else echo "Install it with: $bin/alloy doctor --install"; fi
fi
case :$PATH: in *":$bin:"*) ;; *)
  echo "$bin is not in your PATH. For this terminal, and for the next ones in ~/.profile or your shell's own file:"
  echo "  export PATH=\"$bin:\$PATH\"" ;;
esac
