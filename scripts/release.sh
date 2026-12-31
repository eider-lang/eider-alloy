#!/bin/sh
# Publish VERSION: a tag and a GitHub release with that version's section of CHANGELOG.md.
#
#   sh scripts/release.sh          check, tag, publish
#   sh scripts/release.sh --dry    check, and print what would be published
#
# Refuses when something is not committed or not pushed, the version is out already, CHANGELOG.md has no section for it,
# or the checks on Linux, Windows and macOS have not all passed on this very commit. Before it: set VERSION, `scripts/version.sh sync`, rename "Unreleased", push.
here=$(cd "$(dirname "$0")/.." && pwd -P)
cd "$here" || exit 1
die() { echo "release.sh: $*" >&2; exit 1; }
v=$(sh scripts/version.sh) && sh scripts/version.sh check || exit 1
[ -z "$(git status --porcelain)" ] || die "there are changes that are not committed"
git fetch -q origin main --tags || die "cannot fetch"
head=$(git rev-parse HEAD)
[ "$head" = "$(git rev-parse origin/main)" ] || die "HEAD is not origin/main"
! git rev-parse -q --verify "refs/tags/v$v" > /dev/null || die "v$v exists"
notes=$(awk -v v="$v" '/^## /{ on = ($2 == v); next } on' CHANGELOG.md | sed '/./,$!d')
[ -n "$notes" ] || die "CHANGELOG.md has no section \"## $v\""
for w in CI Windows macOS; do
  ci=$(gh run list --workflow $w --commit "$head" --limit 1 --json conclusion --jq '.[0].conclusion')
  [ "$ci" = success ] || die "$w on $head: ${ci:-not finished, or not started, as not every push starts it: gh workflow run $w}"
done
echo "eider-alloy $v at $head"
[ "$1" != --dry ] || { echo "$notes"; exit 0; }
git tag -a "v$v" -m "eider-alloy $v" && git push -q origin "v$v" || die "cannot push the tag"
printf '%s\n' "$notes" | gh release create "v$v" --title "eider-alloy $v" --notes-file - --verify-tag
