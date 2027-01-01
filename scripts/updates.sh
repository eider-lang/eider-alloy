#!/bin/sh
# Updates from a web server on this machine, with real programs in real windows: a patch, a version that crashes, and what has to
# be refused. Needs python3 and openssl, and what scripts/window.sh needs.
here=$(cd "$(dirname "$0")/.." && pwd -P)
T=$(mktemp -d)
trap 'kill $server 2> /dev/null; rm -rf "$T"' EXIT
. "$here/scripts/window.sh"
unset ALLOY_OUT
fail=0
name=updates$exe mac=
[ "$(uname)" != Darwin ] || name=updates.app mac=/Contents/MacOS/updates
alloy() { sh "$here/scripts/alloy.sh" "$@"; }
mkdir "$T/site" "$T/app"
if [ -n "$exe" ]; then
  "$here/target/serve" "$T/site" > "$T/port" 2>> "$T/log" & server=$!
else
python3 - "$T/site" > "$T/port" 2>> "$T/log" <<'X' & server=$!
import functools, http.server, sys
h = functools.partial(http.server.SimpleHTTPRequestHandler, directory=sys.argv[1])
s = http.server.ThreadingHTTPServer(("127.0.0.1", 0), h)
print(s.server_address[1], flush=True)
s.serve_forever()
X
fi
for i in $(seq 50); do [ -s "$T/port" ] && break; sleep 0.1; done
one=$(alloy key "$T/one.pem") && two=$(alloy key "$T/two.pem") && other=$(alloy key "$T/other.pem") || { echo "FAIL alloy key"; exit 1; }
[ -n "$exe" ] || [ "$(ls -l "$T/one.pem" | cut -c1-10)" = -rw------- ] || { echo "FAIL others can read the key"; fail=1; }
# release <version> <key> <broken>: into the site
release() {
  mkdir -p "$T/$1/updates" && cp -r "$here/tests/updates/." "$T/$1/updates/"
  # The first version has no program beside it, as one of an Alloy that knew of none.
  if [ "$1" != 1.0.0 ]; then
    printf '#include <stdio.h>\nint main(void) { puts("tool %s"); return 0; }\n' "$1" > "$T/$1/tool.c"
    ${CC:-clang} "$T/$1/tool.c" -o "$T/$1/tool$exe" || { echo "FAIL no C compiler"; exit 1; }
    printf '\nprograms = "../tool"\n' >> "$T/$1/updates/alloy.toml"
  fi
  sed -i.bak "s|ALLOY|$here|; s/^version = .*/version = \"$1\"/" "$T/$1/updates/eider.toml"
  [ -z "$mac" ] || sed -i.bak "s|127.0.0.1|localhost|" "$T/$1/updates/main.ei" # the name is what macOS allows without https
  sed -i.bak "s|PORT|$(cat "$T/port")|; s|KEY1|$one|; s|KEY2|$two|; s/BROKEN: bool = false/BROKEN: bool = $3/" "$T/$1/updates/main.ei"
  ALLOY_KEY=$T/$2.pem alloy release "${4:-$T/site}" "$T/$1/updates" > "$T/release.log" 2>&1 || { cat "$T/release.log"; echo "FAIL alloy release $1"; exit 1; }
}
if [ -n "$exe" ]; then machine=windows-x86_64; elif [ -n "$mac" ]; then machine=macos-$(uname -m | sed s/arm64/aarch64/); else machine=linux-$(uname -m); fi
[ "$PROCESSOR_ARCHITECTURE" != ARM64 ] || machine=windows-aarch64
list=$T/site/stable-$machine.txt
engine=
for e in $engines; do [ -n "$engine" ] || ! has_engine "$e" || engine=$e; done
# start <what> <the lines it has to print>: the installed program
n=0
start() {
  what=$1; shift; n=$((n + 1))
  in_window "run$n" "$T/app/${mac:+$name}${mac:-updates}" "$engine" "$engine"
  got=$(grep -E '^(runs|installed|not installed|refused|newest)' "$T/run$n/out" | tr -d '\r')
  if [ "$got" = "$([ $# = 0 ] || printf '%s\n' "$@")" ]; then echo "ok   $what"; else echo "FAIL $what: $got"; tail -5 "$T/run$n/err"; fail=1; fi
}
tool=$T/app/${mac:+$name/Contents/MacOS/}tool$exe
tool_is() { is "$1" "$("$tool" 2>&1 | tr -d '\r')" "tool $2"; }
is() { if [ "$2" = "$3" ]; then echo "ok   $1"; else echo "FAIL $1: $2"; fail=1; fi; }

release 1.0.0 one false
if [ -n "$mac" ]; then cp -R "$T"/1.0.0/updates/target/*.app "$T/app/$name"; else cp "$T/site/updates-1.0.0-$machine" "$T/app/$name"; fi
release 1.1.0 one false
: > "$T/log"
if [ -n "$exe" ]; then # as the installer lists it in the settings of Windows
  listed='HKCU\Software\Microsoft\Windows\CurrentVersion\Uninstall\'$(sed -n 's/^id = "\(.*\)"/\1/p' "$here/tests/updates/alloy.toml")
  trap 'kill $server 2> /dev/null; MSYS_NO_PATHCONV=1 reg delete "$listed" /f > /dev/null 2>&1; rm -rf "$T"' EXIT
  for v in "InstallLocation $(cygpath -w "$T/app")" "DisplayVersion 1.0.0"; do MSYS_NO_PATHCONV=1 reg add "$listed" /v "${v%% *}" /d "${v#* }" /f > /dev/null; done
fi
start "a new version" "runs 1.0.0" "installed 1.1.0" "runs 1.1.0" newest
is "as a patch" "$(grep -a -o 'GET /updates[^ ]*' "$T/log")" "GET /updates-1.0.0-1.1.0-$machine.patch$([ -n "$mac" ] || printf '\nGET /updates-1.1.0-%s.tool%s' "$machine" "$exe")"
tool_is "and the program that comes with it" 1.1.0
if [ -n "$mac" ]; then all=$name; else all="tool$exe $name"; fi
is "and nothing is left of it" "$(echo $(ls "$T/app"))" "$all"
[ -z "$exe" ] || is "and the settings of Windows have its version" "$(MSYS_NO_PATHCONV=1 reg query "$listed" /v DisplayVersion | tr -d '\r' | awk '$1 == "DisplayVersion" { print $3 }')" 1.1.0
[ -z "$mac" ] || codesign --verify --strict "$T/app/$name" || { echo "FAIL the signature of the new version"; fail=1; }
cp "$list" "$T/list-1.1.0"

sed 's/^version .*/version 9.0.0/' "$T/list-1.1.0" > "$list"
start "a changed list" "runs 1.1.0" "refused: the list of updates is not signed by this app's maker"
# A program of 6 MB on a disk of 3: a write fails in the middle.
if unshare -rm true 2> /dev/null; then
  mkdir -p "$T/1.1.5/updates/web" "$T/small" && head -c 6000000 /dev/urandom > "$T/1.1.5/updates/web/large.bin"
  release 1.1.5 one false
  printf '#!/bin/sh\nexec unshare -rm sh -c "mount -t tmpfs -o size=3m none %s && cp %s %s && %s/updates; ls -A %s > %s/left"\n' "$T/small" "$T/app/updates" "$T/small" "$T/small" "$T/small" "$T" > "$T/full"; chmod +x "$T/full"
  n=$((n + 1)); in_window "run$n" "$T/full" "$engine" "$engine"
  is "no room for it" "$(grep installed "$T/run$n/out")" "not installed: cannot write updates.new"
  is "leaves nothing" "$(cat "$T/left")" updates
  rm "$T"/site/*1.1.5*
else
  echo "skip a full disk: no user namespaces"
fi
ALLOY_SHARE=0 release 1.2.0 two false
unset ALLOY_SHARE # the sh of macOS keeps it after a function
start "a share of nobody" "runs 1.1.0" newest
release 1.2.0 two false
p=$T/site/updates-1.1.0-1.2.0-$machine.patch
printf 'XXXX' | dd of="$p" bs=1 seek=30 conv=notrunc 2> /dev/null
: > "$T/log"
start "a damaged patch, and another key" "runs 1.1.0" "installed 1.2.0" "runs 1.2.0" newest
is "the whole file then" "$(grep -a -o 'GET /updates[^ ]*' "$T/log" | grep -v "[.]tool" | tail -1)" "GET /updates-1.2.0-$machine"

tool_is "and the other program is replaced" 1.2.0
if [ -z "$mac" ]; then
  rm "$tool"
  start "a program that is missing comes with the same version" "runs 1.2.0" "installed 1.2.0" "runs 1.2.0" newest
  tool_is "and is there" 1.2.0
  # The power goes when the other program is replaced, and the app is not.
  cp "$tool" "$tool.old"; echo half > "$tool"; echo more > "$T/app/more"
  echo "trying 0 1.2.5 tool$exe +more" > "$T/app/$name.update"
  start "an update that broke off" "runs 1.2.0" newest
  tool_is "is undone" 1.2.0
  is "and leaves nothing" "$(echo $(ls "$T/app"))" "tool$exe $name"
fi

release 1.3.0 one true
start "a version that crashes" "runs 1.2.0" "installed 1.3.0"
tool_is "has its program" 1.3.0
start "crashes again"
start "and again"
start "and the one before is back, which does not take it again" "runs 1.2.0" newest
tool_is "and the other program too" 1.2.0
grep -q "version 1.3.0 did not come up in 3 starts" "$T/run$n/err" || { echo "FAIL it does not say so"; fail=1; }
release 1.5.1 one false
printf 'no program' > "$T/bad"
printf 'XXXX' | dd of="$T/site/updates-1.5.1-$machine" bs=1 seek=5000 conv=notrunc 2> /dev/null; rm "$T"/site/*-1.5.1-*.patch
start "the next one is tried, but is damaged" "runs 1.2.0" "not installed: updates-1.5.1-$machine is damaged"
if [ "$(id -u)" != 0 ]; then
  if [ -n "$exe" ]; then MSYS2_ARG_CONV_EXCL="*" icacls "$T/app" /deny "$USERNAME:(WD,AD)" > /dev/null; else chmod a-w "$T/app"; fi
  got=$(in_window last "$T/app/${mac:+$name}${mac:-updates}" "$engine" "$engine"; grep "^not installed" "$T/last/out")
  if [ -n "$exe" ]; then MSYS2_ARG_CONV_EXCL="*" icacls "$T/app" /remove:d "$USERNAME" > /dev/null; else chmod u+w "$T/app"; fi
  case $got in *"is not the user's to change"*) echo "ok   not where the user may not write" ;; *) echo "FAIL a directory that is not the user's: $got"; fail=1 ;; esac
fi
[ $fail = 0 ] && echo "ALL OK"
exit $fail
