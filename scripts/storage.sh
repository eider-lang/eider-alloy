#!/bin/sh
# What apps store: two of them do not see each other's, one can keep nothing, and settings survive a kill while they are written.
# Needs what scripts/window.sh needs.
here=$(cd "$(dirname "$0")/.." && pwd -P)
T=$(mktemp -d)
trap 'rm -rf "$T"' EXIT
. "$here/scripts/window.sh"
sh "$here/scripts/alloy.sh" build "$here/tests/storage" || exit $?
app=$here/target/storage

# finds <run> <engine> <id> <forget or ""> <what the page must find>: runs of one engine share a home
finds() {
  printf '#!/bin/sh\nexport HOME="%s/home-%s" STORAGE_ID=%s STORAGE_DO=%s\nexport APPDATA="$HOME/config" LOCALAPPDATA="$HOME/local"\nexec "%s"\n' "$T" "$2" "$3" "$4" "$app" > "$T/$2-$1.sh"; chmod +x "$T/$2-$1.sh"
  if in_window "$2-$1" "$T/$2-$1.sh" "$2" "$2" && grep -q "^ok found $5\$" "$T/$2-$1/out"; then echo "ok   $2: $1"
  else cat "$T/$2-$1/out"; echo "FAIL $2: $1"; return 1; fi
}
engine() {
  mkdir "$T/home-$1"; bad=0
  finds first "$1" org.example.one "" null || bad=1
  finds again "$1" org.example.one "" kept || bad=1
  finds forgetful "$1" org.example.two forget null || bad=1
  finds another-app-and-nothing-left "$1" org.example.two "" null || bad=1
  return $bad
}
kills() {
  mkdir "$T/settings"; bad=0
  export HOME="$T/settings" APPDATA="$T/settings/config" LOCALAPPDATA="$T/settings/local" STORAGE_ID=org.example.killed
  for i in 1 3 5 7 9; do
    : > "$T/writing"
    STORAGE_DO=write "$app" > "$T/writing" & p=$!
    for k in $(seq 100); do [ -s "$T/writing" ] && break; sleep 0.05; done
    sleep "0.0$((i % 10))$((i * 7 % 10))"
    kill -9 $p; wait $p 2> /dev/null
    got=$(STORAGE_DO=read "$app")
    [ "$got" = whole ] || { echo "FAIL settings after a kill: $got"; bad=1; }
  done
  [ $bad = 0 ] && echo "ok   settings are whole after each of 5 kills"
  return $bad
}
fail=0 jobs=
for e in $engines; do has_engine "$e" && { engine "$e" & jobs="$jobs $!"; }; done
kills 2> /dev/null & jobs="$jobs $!"
for j in $jobs; do wait "$j" || fail=1; done
[ $fail = 0 ] && echo "ALL OK"
exit $fail
