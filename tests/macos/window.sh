#!/bin/sh
# Builds and runs tests/macos/window.ei. EI: the compiler (else the one the workflow has built).
cd "$(dirname "$0")/../.." || exit 1
ei=${EI:-target/eider-lang/scripts/ei}
mkdir -p target/macos
# `build --lib` also links a shared library, which has to leave AppKit's symbols open
EIDER_CFLAGS='-Wl,-undefined,dynamic_lookup' $ei build --lib tests/macos/window.ei -o target/macos/window || exit 1
clang -o target/macos/run -Wl,-e,_eider_app_main -Wl,-u,_eider_app_main -Wl,-u,_eider_on_message target/macos/libwindow.a \
  -framework AppKit -framework WebKit || exit 1
target/macos/run & pid=$!
( sleep 60; kill $pid 2>/dev/null && echo "FAIL no answer in a minute" ) & watch=$!
wait $pid; code=$?
kill $watch 2>/dev/null
echo "exit $code"; exit $code
