#!/bin/sh
# The `alloy` command: its errors, `caps`, an app outside this repository, and `alloy dev` in a real window, which has to follow
# changes of the Eider code. Needs what scripts/window.sh needs.
#
#   sh scripts/tools.sh        all of it
#   sh scripts/tools.sh dev    `alloy test`, `dev`, `page` and `crash`: what of it runs on a Mac too
here=$(cd "$(dirname "$0")/.." && pwd -P)
T=$(mktemp -d)
trap 'rm -rf "$T"' EXIT
. "$here/scripts/window.sh"
unset ALLOY_OUT ALLOY_DEV_URL
fail=0
for engine in $engines; do has_engine $engine && break; done
[ "$(uname)" != Darwin ] || in_window() { # not a .app: `alloy dev` runs the program itself
  mkdir -p "$T/$1/home"
  EIDER_HOME=${EIDER_HOME:-$HOME/.eider} HOME=$T/$1/home ALLOY_ENGINE_LOG=1 "$2" > "$T/$1/out" 2> "$T/$1/err"
}
alloy() { sh "$here/scripts/alloy.sh" "$@"; }
# says <what> <pattern> <exit code> <arguments>: what the command prints has the pattern
says() {
  what=$1 pattern=$2 wanted=$3
  shift 3
  got=$(alloy "$@" 2>&1); code=$?
  if [ $code = "$wanted" ] && printf '%s\n' "$got" | grep -q -e "$pattern"; then echo "ok   $what"; else echo "FAIL $what (exit $code): $got"; fail=1; fi
}
if [ "$1" != dev ]; then # as it was, not indented
says "a command that is none" "no such command: buld" 1 buld
says "an option that is none" "no such option: --jsn" 1 build --jsn
says "a directory without an app" "is no app" 1 build "$T"
says "the same as JSON" '^{"ok":false,"error":"' 1 build "$T" --json
says "doctor finds Eider" "^ok   Eider" 0 doctor
says "a new app" "made $T/out" 0 new html "$T/out"
grep -q "^# out$" "$T/out/AGENTS.md" && grep -q '`web/`' "$T/out/AGENTS.md" && echo "ok   which tells agents how to work on it" || { echo "FAIL AGENTS.md"; fail=1; }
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
printf '[package]\nname = "dep"\nversion = "1.0.0"\neider = "0.14"\n' > "$T/dep/eider.toml"
printf 'fn name() -> str { "dep" }\n' > "$T/dep/dep.ei"
printf '\n[deps.dep]\npath = "%s"\nuses = ["fs"]\n' "$T/dep" >> "$T/out/eider.toml"
sed -i 's/^import alloy$/import alloy\nimport dep/; s/^    app.run()/    let called = dep.name()\n&/' "$T/out/main.ei"
says "a dependency that reaches nothing" "built" 0 build "$T/out"
echo 'programs = "no-tool"' >> "$T/out/alloy.toml"
says "a program beside the app that is not there" 'alloy.toml: `programs`: there is no ' 1 build "$T/out"
sed -i '/^programs/d' "$T/out/alloy.toml"
printf 'import std.fs\nfn name() -> str uses fs { if fs.exists("x".bytes()) { "dep" } else { "" } }\n' > "$T/dep/dep.ei"
says "the same as JSON, with the place and the fix" '"problems":\[{"kind":"error","code":"E0204","message":".*","file":"main.ei","line":2,"column":1,"fix":\["to allow it' 1 build --dev "$T/out" --json
says "a dependency that has come to reach files" "dep 1.0.0 now also uses: fs" 1 build "$T/out"
echo 'nmae = "x"' >> "$T/out/alloy.toml"
says "a misspelled key" 'alloy.toml:4: unknown key `nmae`: do you mean `name`?' 1 build "$T/out"
sed -i 's/^nmae.*/program = "my notes"/' "$T/out/alloy.toml"
says "a name that no package can have" 'alloy.toml: `program`: `my notes` cannot be the name of a program and its package: letters, digits, - _ + and dots' 1 build "$T/out"
sed -i 's/^program.*//; s/^id = .*/id = "notes"/' "$T/out/alloy.toml"
says "an id without a dot" "is no id" 1 build "$T/out"

says "reports that are not there" "is not there" 1 crash "$here/examples/notes" "--log=$T/none.log"
fi

# alloy test, on the example that the guide builds
notes=$here/examples/notes
says "the guide's app passes its tests" "ok   notes.test.js: exports" 0 test "$notes"
"$here/target/alloy" new html "$T/tested" --local > /dev/null
printf "test('sees nothing', async (app) => { await app.click('Nothing') })\n" > "$T/tested/tests/bad.test.js"
says "a test that fails" 'FAIL bad.test.js: sees nothing: waited 5 seconds for "Nothing"' 1 test "$T/tested"
mkdir "$T/no"; printf '#!/bin/sh\nexit 1\n' > "$T/no/Xvfb"; chmod +x "$T/no/Xvfb"
[ "$(uname)" != Linux ] || got=$(unset DISPLAY WAYLAND_DISPLAY; PATH=$T/no:$PATH; alloy test "$T/tested" 2>&1); code=$?
if [ "$(uname)" != Linux ]; then echo "skip a display that does not start: this system has one"; elif [ $code = 1 ] && printf '%s\n' "$got" | grep -q "Xvfb did not start"; then echo "ok   a display that does not start"; else echo "FAIL a display that does not start (exit $code): $got"; fail=1; fi
says "the same as JSON, with the line and the page" '^{"ok":false,"tests":\[.*{"file":"tests/bad.test.js","test":"sees nothing","ok":false,"error":"waited .* the page has .*Greet.*","line":1,"page":".*"picture":".*/pictures/bad-sees-nothing.png"' 1 test "$T/tested" --json
says "an app without tests" "no files that end in .test.js" 1 test "$here/examples/hello"
# ALLOY_TRACE names the calls
{ echo stores; sed -e '/^DRIVE$/{' -e "r $here/js/drive.js" -e d -e '}' "$here/js/test.js" | sed -e '/^ACCESS$/{' -e "r $here/js/access.js" -e d -e '}'; echo "test('stores', async (app) => { await alloy.invoke('store.set', { key: 'k', value: 'v' }) })"; } > "$T/script.js"
printf '#!/bin/sh\nexport ALLOY_TRACE=1 ALLOY_TEST="%s/script.js"\n"%s"; code=$?; echo ended; exit $code\n' "$T" "$notes/target/notes.build/test" > "$T/traced"; chmod +x "$T/traced"
in_window stores "$T/traced" "$engine" "$engine" || { cat "$T/stores/out"; fail=1; }
# (on a slow machine a call waits, and the line says so)
grep -q "^alloy: call store.set: .* ms.*, .* bytes in" "$T/stores/err" && echo "ok   ALLOY_TRACE" || { grep "^alloy" "$T/stores/err"; echo "FAIL ALLOY_TRACE"; fail=1; }
# a program that is not for tests takes no notice
says "the notes, as a release" "built" 0 build "$notes"
printf '#!/bin/sh\nexport ALLOY_TEST="%s/script.js"\n"%s" & p=$!\nsleep 5\nkill $p\n' "$T" "$notes/target/notes" > "$T/release.sh"; chmod +x "$T/release.sh"
in_window released "$T/release.sh" "$engine" "$engine"
if grep -q "^alloy: engine" "$T/released/err" && ! grep -q "stores" "$T/released/out"; then echo "ok   a release runs no tests"; else cat "$T/released/out"; echo "FAIL a release runs no tests"; fail=1; fi

# installed, away from this checkout: the app asks for Alloy's release
XDG_DATA_HOME=$T/share ALLOY_BIN=$T/bin sh "$here/install.sh" --here > "$T/install.log" 2>&1 || { cat "$T/install.log"; echo "FAIL install.sh"; fail=1; }
bin=$T/bin; [ -z "$exe" ] || bin=$(cygpath -u "$bin")
got=$(cd "$T" && PATH=$bin:$PATH env alloy new html installed 2>&1; grep -c "^git = .*eider-alloy.git\"" "$T/installed/eider.toml"; grep "^version = \"$(cat "$here/VERSION")\"" "$T/installed/eider.toml")
case $got in *"made "*"/installed"*1*version*) echo "ok   an installed alloy" ;; *) echo "FAIL an installed alloy: $got"; fail=1 ;; esac

# alloy dev
mkdir "$T/app" && cp -r "$here/tests/dev/." "$T/app/" && sed "s|ALLOY|$here|" "$here/tests/dev/eider.toml" > "$T/app/eider.toml"
export ALLOY_TEST_LOG=$T/log
: > "$T/log"
# chosen files, and what stands in for the desktop in tests: the last of them is to fail
mkdir -p "$T/app/tests" "$T/app/target/chosen" && cp "$here/tests/dev/desk.test.js" "$T/app/tests/"
printf 'of a' > "$T/app/target/chosen/a.txt"; printf 'of b' > "$T/app/target/chosen/b.txt"; echo no > "$T/app/target/outside.txt"
got=$(alloy test "$T/app" 2>&1); code=$?
printf '%s\n' "$got" | grep "^ok"
if [ $code = 1 ] && [ "$(printf '%s\n' "$got" | grep -c '^ok')" = 9 ] && printf '%s\n' "$got" | grep -q 'console: error: something odd'; then echo "ok   alloy test: files, clipboard, notices, time and console"; else echo "FAIL alloy test: files, clipboard, notices, time and console (exit $code): $got"; fail=1; fi
for p in desk-the-page desk-fails-to-see-what-it-tells; do
  [ "$(head -c 4 "$T/app/target/app.build/pictures/$p.png" | tail -c 3)" = PNG ] && echo "ok   alloy test: $p.png" || { echo "FAIL alloy test: no $p.png"; fail=1; }
done
printf '#!/bin/sh\necho $$ > "$0.pid"\nexec "%s" dev "%s"\n' "$here/target/alloy" "$T/app" > "$T/dev"; chmod +x "$T/dev"
heard() { # what the page has to say, within 20 seconds
  for i in $(seq 200); do [ "$(tail -1 "$T/log")" = "$1" ] && { echo "ok   $2"; return; }; kill -0 $window 2>/dev/null || break; sleep 0.1; done
  echo "FAIL $2: $(tail -1 "$T/log")"; fail=1
}
word() { sed "s/^const WORD.*/const WORD: $1/" "$T/app/main.ei" > "$T/main.ei" && : > "$T/app/main.ei" && sleep 0.2 && cat "$T/main.ei" > "$T/app/main.ei"; } # as editors save: emptied, then written, and so slowly that `alloy dev` sees it empty
for e in $engine; do
  : > "$T/log"; word 'str = "one"'
  in_window "$e" "$T/dev" "$e" "$e" & window=$!
  for i in $(seq 100); do [ -s "$T/dev.pid" ] && break; sleep 0.1; done; sleep 0.3
  says "$e: alloy page waits until the app is there" '^  button "Again"' 0 page look "--in=$T/app"
  heard "word one 0.3.7" "$e: the app runs, and knows its version"
  kill -0 $window 2>/dev/null || { cat "$T/$e/out" "$T/$e/err"; echo "FAIL $e: alloy dev has ended"; exit 1; }
  word 'str = "two"'
  heard "word two 0.3.7" "$e: a change of its code"
  # as an agent works: it looks, uses the page, and calls a command that crashes
  says "$e: it clicks" 'pressed 1' 0 page click Again "--in=$T/app"
  says "$e: and says what else there is" 'the page has .*"Again"' 1 page click Agian "--in=$T/app"
  says "$e: it calls a command" '^{"ok":true,"value":"two 0.3.7"}$' 0 page call word null --json "--in=$T/app"
  says "$e: and Eider's cryptography" '"value":"32 186 173"' 0 page call digest '"abc"' --json "--in=$T/app"
  says "$e: who cannot use the page, and how to fix it" '"problems":\[{"rule":"language".*"fix":"<html lang=' 1 page accessible --json "--in=$T/app"
  says "$e: it runs JavaScript" '^42$' 0 page eval '6 * 7' "--in=$T/app"
  says "$e: or says that it is none" 'this is no JavaScript' 1 page eval '6 *' "--in=$T/app"
  got=$(alloy page eval 'void setTimeout(() => missing.at)' "--in=$T/app"; sleep 0.3)
  says "$e: errors of the page are still heard" "error: ReferenceError.*missing" 0 page console "--in=$T/app"
  says "$e: it draws the page" 'wrote' 0 page picture "$T/$e.png" "--in=$T/app"
  [ "$(head -c 4 "$T/$e.png" | tail -c 3)" = PNG ] && echo "ok   $e: as a PNG" || { echo "FAIL $e: no PNG"; fail=1; }
  says "$e: a window that is not open" 'only: main' 1 page look --window=x "--in=$T/app"
  says "$e: what the page has told the console" 'log: pressed 1' 0 page console "--in=$T/app"
  says "$e: what the page has called" 'call word(null): [0-9.]* ms, 4 bytes in, 11 out' 0 page calls "--in=$T/app"
  # It keeps a processor busy for ten seconds. Meanwhile the page goes on, and so do the checks that follow.
  got=$(alloy page eval 'void (() => { window.longest = 0; window.slow = alloy.invoke("slow", 1).finally(() => { window.slow = 0 }); let last = performance.now(); const frame = (now) => { window.longest = Math.max(window.longest, now - last); last = now; if (slow) requestAnimationFrame(frame) }; requestAnimationFrame(frame) })()' "--in=$T/app")
  says "$e: a call that still runs" 'call slow(1): still running' 0 page calls "--in=$T/app"
  for c in item:'main.ei:[0-9]*' value:'v.unwrap()' error:'no such note' divide:'divided by zero' overflow:'too large or too small' narrow:'does not fit' assert:'was not so'; do
    says "$e: a handler that crashes" 'crash' 1 page call "${c%%:*}" 5 "--in=$T/app"
    got=$(cat "$T/$e/home/.local/state/org.example.alloy-dev/reports.log" 2> /dev/null || cat "$T/$e/home/local/org.example.alloy-dev/State/reports.log" 2> /dev/null || cat "$T/$e/home/Library/Application Support/org.example.alloy-dev/State/reports.log")
    printf '%s\n' "$got" > "$T/reports.log"
    says "$e: alloy crash knows it: ${c%%:*}" "${c#*:}" 0 crash "$T/app" "--log=$T/reports.log"
    says "$e: and what to do" '"cause_known":true,"fix":\["' 0 crash "$T/app" "--log=$T/reports.log" --json
  done
  for i in $(seq 60); do [ "$(alloy page eval slow "--in=$T/app")" = 0 ] && break; sleep 0.3; done
  says "$e: and that it was slow, and in what" '"name":"slow","argument":"1","running":false,"ok":true,"ms":1[0-9]\{4\}.*"steps":\[{"name":"read","times":3,.*{"name":"query","times":1,"ms":1[0-9]\{4\}' 0 page calls --json "--in=$T/app"
  says "$e: which held up no frame of the window" '^[0-9]\{1,3\}$' 0 page eval 'Math.round(window.longest)' "--in=$T/app"
  says "$e: the panel of calls" '^Calls to the app.*slow.*1[0-9]\{4\}\.[0-9] ms' 0 page eval '(dispatchEvent(new KeyboardEvent("keydown", { ctrlKey: true, shiftKey: true, code: "KeyL" })), window[Symbol.for("alloy.calls")].show(true).innerText.replace(/\s+/g, " "))' "--in=$T/app"
  got=$(alloy page picture "$T/panel.png" "--in=$T/app"); [ -z "$KEEP" ] || cp "$T/panel.png" "$KEEP"
  word 'i32 = "two"'
  heard "overlay main.ei" "$e: an error shows over the page"
  word 'str = "three"'
  heard "word three 0.3.7" "$e: and is gone with the next change"
  word 'str = "three"'; sleep 0.8 # the same again is not a change
  kill "$(cat "$T/dev.pid")"
  wait $window; code=$?
  grep "built again" "$T/$e/err"
  [ "$(grep -c "built again" "$T/$e/err")" = 2 ] && echo "ok   $e: once for each change" || { echo "FAIL $e: not once for each change"; fail=1; }
  grep -q "^How to fix it" "$T/$e/err" && echo "ok   $e: alloy dev says how to fix a crash" || { echo "FAIL $e: no advice"; fail=1; }
  ! grep -q " app$" "$T/reports.log" && echo "ok   $e: and closed in order each time" || { echo "FAIL $e: it did not close in order"; fail=1; }
  # a crash in native code: in C's atoi, which the app has given 8 for an address
  rm -f "$T/dev.pid"
  in_window "$e-native" "$T/dev" "$e" "$e" & window=$!
  for i in $(seq 100); do [ -s "$T/dev.pid" ] && break; sleep 0.1; done; sleep 0.3
  got=$(alloy page wait "The page." "--in=$T/app" && { alloy page call native 8 "--in=$T/app" & sleep 3; kill $! 2> /dev/null; } 2>&1)
  for i in $(seq 250); do kill -0 $window 2> /dev/null || break; sleep 0.1; done # the system may write down the whole memory first
  if kill -0 $window 2> /dev/null; then echo "alloy dev goes on: $got"; kill "$(cat "$T/dev.pid")"; wait $window; fi
  if grep -q "main.ei:$(grep -n 'atoi(at)' "$T/app/main.ei" | cut -d: -f1)$" "$T/$e-native/err" && grep -q "an address that is 0" "$T/$e-native/err" && grep -q "^How to fix it" "$T/$e-native/err"; then echo "ok   $e: a crash in native code has its line, and what to do"; else cat "$T/$e-native/err"; find "$T/$e-native" -name reports.log -exec tail -20 {} \;; echo "FAIL $e: a crash in native code"; fail=1; fi
  # and the same in a program for users, which has no lines in it when it is packaged: its next start writes the report
  says "$e: the app, for users" 'built' 0 build "$T/app"
  printf '#!/bin/sh\nfor d in native deep; do ALLOY_TEST_DOOMED=$d "%s"; done; "%s" --alloy-reports; echo ended\n' "$T/app/target/app$exe" "$T/app/target/app$exe" > "$T/doomed"; chmod +x "$T/doomed"
  in_window "$e-users" "$T/doomed" "$e" "$e"
  log=$(find "$T/$e-users" -name reports.log | head -1)
  says "$e: its report has the line, from the build" '"kind":"native".*"file":"main.ei","line":'"$(grep -n 'atoi(at)' "$T/app/main.ei" | cut -d: -f1)"',.*"cause_known":true' 0 crash "$T/app" "--log=$log" --json --all
  says "$e: a function that calls itself without end, too" '"kind":"native".*until the stack was full","file":"main.ei","line":'"$(grep -n '^fn deep' "$T/app/main.ei" | cut -d: -f1)"',.*"cause_known":true' 0 crash "$T/app" "--log=$log" --json
  [ $fail = 0 ] || [ "$(uname)" != Darwin ] || { at=$(sed -n 's/^  app+//p' "$log"); atos -i -fullPath -o "$T/app/target/app.build/lines" $at; } # what the system says
  grep -q "^ended" "$T/$e/out" || { cat "$T/$e/out" "$T/$e/err"; echo "FAIL $e: the app did not end with alloy dev"; fail=1; }
done
[ $fail = 0 ] && echo "ALL OK"
exit $fail
