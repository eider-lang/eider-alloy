#!/bin/sh
# scripts/updates.sh with the Eider that the workflow has built.
here=$(cd "$(dirname "$0")/../.." && pwd -P)
T=$(mktemp -d)
trap 'rm -rf "$T"' EXIT
. "$here/tests/macos/eider.sh"
sh "$here/scripts/updates.sh"
