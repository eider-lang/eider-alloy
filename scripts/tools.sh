#!/bin/sh
# The `alloy` command: its errors, `caps`, an app outside this repository, and `alloy dev` in a real window, which has to follow
# changes of the Eider code. Needs what scripts/window.sh needs.
here=$(cd "$(dirname "$0")/.." && pwd -P)
T=$(mktemp -d)
trap 'rm -rf "$T"' EXIT
. "$here/scripts/window.sh"
unset ALLOY_OUT ALLOY_DEV_URL
fail=0
alloy() { sh "$here/scripts/alloy.sh" "$@"; }
# says <what> <pattern> <exit code> <arguments>: what the command prints has the pattern
says() {
  what=$1 pattern=$2 wanted=$3
  shift 3
  got=$(alloy "$@" 2>&1); code=$?
  if [ $code = "$wanted" ] && printf '%s\n' "$got" | grep -q -e "$pattern"; then echo "ok   $what"; else echo "FAIL $what (exit $code): $got"; fail=1; fi
}
says "a command that is none" "no such command: buld" 1 buld
says "an option that is none" "no such option: --jsn" 1 build --jsn
says "a directory without an app" "is no app" 1 build "$T"
says "the same as JSON" '^{"ok":false,"error":"' 1 build "$T" --json
says "doctor finds Eider" "^ok   Eider" 0 doctor
says "a new app" "made $T/out" 0 new html "$T/out"
says "not twice" "is not empty" 1 new html "$T/out"
says "no such template" "only for html" 1 new ember "$T/other"
says "a bad name" "must begin with" 1 new html "$T/9x"
says "it builds" "built $T/out/target/out" 0 build "$T/out"
says "what it can reach" "^alloy can use ffi" 0 caps "$T/out"
says "more than was accepted" "alloy ffi" 1 caps --check "$T/out"
says "accepted" "wrote" 0 caps --accept "$T/out"
says "and no more than that" "no package can reach more" 0 caps --check "$T/out"
sed -i 's/uses threads/uses threads, fs/; s/^    app.run()/    let there = std.fs.exists("x".bytes())\n&/; s/^import alloy$/import alloy\nimport std.fs/; s/std\.fs\.exists/fs.exists/' "$T/out/main.ei"
says "the app reaches files too" "out fs" 1 caps --check "$T/out"
says "which stops a build" "out fs" 1 build "$T/out"
says "but not one for development" "built" 0 build --dev "$T/out"
says "accepted again" "wrote" 0 caps --accept "$T/out"
# a package that comes to use files in a patch release, with the grant that its author asks for
mkdir "$T/dep"
printf '[package]\nname = "dep"\nversion = "1.0.0"\neider = "0.10"\n' > "$T/dep/eider.toml"
printf 'pub fn name() -> str { "dep" }\n' > "$T/dep/dep.ei"
printf '\n[deps.dep]\npath = "%s"\nuses = ["fs"]\n' "$T/dep" >> "$T/out/eider.toml"
sed -i 's/^import alloy$/import alloy\nimport dep/; s/^    app.run()/    let called = dep.name()\n&/' "$T/out/main.ei"
says "a dependency that reaches nothing" "built" 0 build "$T/out"
printf 'import std.fs\npub fn name() -> str uses fs { if fs.exists("x".bytes()) { "dep" } else { "" } }\n' > "$T/dep/dep.ei"
says "a dependency that has come to reach files" "dep 1.0.0 now also uses: fs" 1 build "$T/out"
echo 'nmae = "x"' >> "$T/out/alloy.toml"
says "a misspelled key" 'alloy.toml:4: unknown key `nmae`: do you mean `name`?' 1 build "$T/out"
sed -i 's/^nmae.*//; s/^id = .*/id = "notes"/' "$T/out/alloy.toml"
says "an id without a dot" "is no id" 1 build "$T/out"

# alloy test, on the example that the guide builds
notes=$here/examples/notes
says "the guide's app passes its tests" "ok   notes.test.js: exports" 0 test "$notes"
"$here/target/alloy" new html "$T/tested" --local > /dev/null
printf "test('sees nothing', async (app) => { await app.click('Nothing') })\n" > "$T/tested/tests/bad.test.js"
says "a test that fails" 'FAIL bad.test.js: sees nothing: waited 5 seconds for "Nothing"' 1 test "$T/tested"
mkdir "$T/no"; printf '#!/bin/sh\nexit 1\n' > "$T/no/Xvfb"; chmod +x "$T/no/Xvfb"
[ -n "$exe" ] || got=$(unset DISPLAY WAYLAND_DISPLAY; PATH=$T/no:$PATH; alloy test "$T/tested" 2>&1); code=$?
if [ -n "$exe" ]; then echo "skip a display that does not start: Windows has one"; elif [ $code = 1 ] && printf '%s\n' "$got" | grep -q "Xvfb did not start"; then echo "ok   a display that does not start"; else echo "FAIL a display that does not start (exit $code): $got"; fail=1; fi
says "an app without tests" "no files that end in .test.js" 1 test "$here/examples/hello"
# ALLOY_TRACE names the calls
for engine in $engines; do has_engine $engine && break; done
{ cat "$here/js/test.js"; echo "test('stores', async (app) => { await alloy.invoke('store.set', { key: 'k', value: 'v' }) })"; } > "$T/script.js"
sed -i '1s/^/stores\n/' "$T/script.js"
printf '#!/bin/sh\nexport ALLOY_TRACE=1 ALLOY_TEST="%s/script.js"\n"%s"; code=$?; echo ended; exit $code\n' "$T" "$notes/target/notes.build/test" > "$T/traced"; chmod +x "$T/traced"
in_window stores "$T/traced" "$engine" "$engine" || { cat "$T/stores/out"; fail=1; }
# (on a slow machine a call waits, and the line says so)
grep -q "^alloy: call store.set: .* ms.*, .* bytes in" "$T/stores/err" && echo "ok   ALLOY_TRACE" || { grep "^alloy" "$T/stores/err"; echo "FAIL ALLOY_TRACE"; fail=1; }
# a program that is not for tests takes no notice
says "the notes, as a release" "built" 0 build "$notes"
printf '#!/bin/sh\nexport ALLOY_TEST="%s/script.js"\ntimeout 5 "%s"\n' "$T" "$notes/target/notes" > "$T/release.sh"; chmod +x "$T/release.sh"
in_window released "$T/release.sh" "$engine" "$engine"
if grep -q "^alloy: engine" "$T/released/err" && ! grep -q "stores" "$T/released/out"; then echo "ok   a release runs no tests"; else cat "$T/released/out"; echo "FAIL a release runs no tests"; fail=1; fi

# installed, away from this checkout: the app asks for Alloy's release
XDG_DATA_HOME=$T/share ALLOY_BIN=$T/bin sh "$here/install.sh" --here > "$T/install.log" 2>&1 || { cat "$T/install.log"; echo "FAIL install.sh"; fail=1; }
bin=$T/bin; [ -z "$exe" ] || bin=$(cygpath -u "$bin")
got=$(cd "$T" && PATH=$bin:$PATH env alloy new html installed 2>&1; grep -c "^git = .*eider-alloy.git\"" "$T/installed/eider.toml"; grep "^version = \"$(cat "$here/VERSION")\"" "$T/installed/eider.toml")
case $got in *"made $T/installed"*1*version*) echo "ok   an installed alloy" ;; *) echo "FAIL an installed alloy: $got"; fail=1 ;; esac

# alloy dev
mkdir "$T/app" && cp -r "$here/tests/dev/." "$T/app/" && sed -i "s|ALLOY|$here|" "$T/app/eider.toml"
export ALLOY_TEST_LOG=$T/log
: > "$T/log"
printf '#!/bin/sh\necho $$ > "$0.pid"\nexec "%s" dev "%s"\n' "$here/target/alloy" "$T/app" > "$T/dev"; chmod +x "$T/dev"
heard() { # what the page has to say, within 20 seconds
  for i in $(seq 200); do [ "$(tail -1 "$T/log")" = "$1" ] && { echo "ok   $2"; return; }; kill -0 $window 2>/dev/null || break; sleep 0.1; done
  echo "FAIL $2: $(tail -1 "$T/log")"; fail=1
}
word() { sed "s/^const WORD.*/const WORD: $1/" "$T/app/main.ei" > "$T/main.ei" && cat "$T/main.ei" > "$T/app/main.ei"; }
for e in $engine; do
  : > "$T/log"; word 'str = "one"'
  in_window "$e" "$T/dev" "$e" "$e" & window=$!
  heard "word one 0.3.7" "$e: the app runs, and knows its version"
  word 'str = "two"'
  heard "word two 0.3.7" "$e: a change of its code"
  word 'i32 = "two"'
  heard "overlay main.ei" "$e: an error shows over the page"
  word 'str = "three"'
  heard "word three 0.3.7" "$e: and is gone with the next change"
  kill "$(cat "$T/dev.pid")"
  wait $window; code=$?
  grep "built again" "$T/$e/err"
  grep -q "^ended" "$T/$e/out" || { cat "$T/$e/out" "$T/$e/err"; echo "FAIL $e: the app did not end with alloy dev"; fail=1; }
done
[ $fail = 0 ] && echo "ALL OK"
exit $fail
