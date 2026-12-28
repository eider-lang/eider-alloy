#!/bin/sh
# eider-alloy's tests.
#
#   sh scripts/test.sh             scripts/build.sh, then every test
#   NOBUILD=1 sh scripts/test.sh   skip scripts/build.sh (the locks are already fetched)
#
# Every tests/*.ei and examples/*/tests/*.ei is run with the toolchain's compiler (`eider run`) and its
# output compared with the .out next to it. The tests in TSAN (they use threads) are then
# built once under ThreadSanitizer and run once each, when $CC can build a TSan program
# (else `skip`). Prints `ok   <test>` or `FAIL <test>` with a diff, then `ALL OK`; exits 1
# on a failure, 2 when there is no usable toolchain (scripts/env.sh).
TSAN="tests/session.ei"
here=$(cd "$(dirname "$0")/.." && pwd -P)
if [ -z "$NOBUILD" ]; then
  sh "$here/scripts/build.sh" || exit $?
fi
. "$here/scripts/env.sh"
cd "$here" || exit 1
fail=0
windows=
if command -v cygpath > /dev/null; then
  # Nothing of the other systems is there to link with, and nothing calls it.
  windows=tests/windows/*.ei
  mkdir -p target/t && ${CC:-clang} -O1 -c tests/windows/glib.c -o target/t/glib.o || exit 1
  stand="$(cygpath -m "$here")/target/t/glib.o -Wno-unused-command-line-argument -Wl,-Xlink=-force:unresolved -lbcrypt -lntdll"
fi
for f in tests/*.ei $windows examples/*/tests/*.ei; do
  [ -f "$f" ] && [ -f "${f%.ei}.out" ] || continue
  flags=
  # an app finds GLib when it runs; a test that calls it is linked with it. What macOS has instead stays open: nothing calls it here.
  out=${f%.ei}.out
  if [ -n "$windows" ]; then
    ! grep -q "^// links GLib" "$f" || flags=$stand
    # Links need a right there that not everybody has (Settings, System, For developers).
    if grep -q "fs.symlink" "$f" && ! (MSYS=winsymlinks:nativestrict ln -s nothing "target/t/link.$$") 2> /dev/null; then out=${f%.ei}.nolinks.out; echo "note: $f without links, which this user may not make"; fi
    # with them, a link is refused also where it leads to a file inside (winscope.ei)
    [ "$out" != "${f%.ei}.out" ] || [ ! -f "${f%.ei}.windows.out" ] || out=${f%.ei}.windows.out
    rm -f "target/t/link.$$"
  elif grep -q "^// links GLib" "$f"; then flags="-Wl,--unresolved-symbols=ignore-all,--no-as-needed -l:libglib-2.0.so.0 -l:libgobject-2.0.so.0"; fi
  if [ -z "$windows" ] && grep -q "^// links gcrypt" "$f"; then flags="$flags -l:libgcrypt.so.20"; fi
  got=$(EIDER_CFLAGS=$flags; export EIDER_CFLAGS; ei run "$f" 2>&1 < /dev/null)
  if [ "$got" = "$(cat "$out")" ]; then echo "ok   $f"; else echo "FAIL $f"; echo "$got" | diff "$out" - | head -10; fail=1; fi
done
if [ -n "$TSAN" ]; then
  CC=${CC:-clang}
  export CC
  T=$(mktemp -d)
  trap 'rm -rf "$T"' EXIT
  printf 'int main(void) { return 0; }\n' > "$T/probe.c"
  if $CC -fsanitize=thread -o "$T/probe" "$T/probe.c" 2>/dev/null && "$T/probe"; then
    for f in $TSAN; do
      if ! (EIDER_CACHE=off EIDER_CFLAGS="-fsanitize=thread -g"; export EIDER_CACHE EIDER_CFLAGS; ei build "$f" -o "$T/t") > "$T/log" 2>&1; then
        echo "FAIL $f (tsan): build"; cat "$T/log"; fail=1; continue
      fi
      got=$(TSAN_OPTIONS="halt_on_error=1 exitcode=66" "$T/t" < /dev/null 2>&1)
      if [ "$got" = "$(cat "${f%.ei}.out")" ]; then echo "ok   $f (tsan)"; else echo "FAIL $f (tsan)"; echo "$got" | diff "${f%.ei}.out" - | head -20; fail=1; fi
    done
  else
    echo "skip tsan runs ($TSAN): $CC cannot build a -fsanitize=thread program"
  fi
fi
[ $fail = 0 ] && echo "ALL OK"
exit $fail
