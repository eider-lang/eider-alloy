#!/bin/sh
# Packages (alloy package) of the test app tests/alloy-parcel.
#
#   sh scripts/package.sh build <directory>   makes a .deb, and an .rpm where there is rpmbuild
#   sh scripts/package.sh try <file>          as root, on a system that may be thrown away: installs it, which has to bring WebKitGTK,
#                                             starts the app from its menu entry, and removes it
here=$(cd "$(dirname "$0")/.." && pwd -P)
die() { echo "FAIL $*"; exit 1; }
case $1 in
build)
  mkdir -p "$2" && ALLOY_OUT=$(cd "$2" && pwd -P) && export ALLOY_OUT || exit 1
  sh "$here/scripts/alloy.sh" package deb "$here/tests/alloy-parcel" || die "deb"
  if command -v rpmbuild > /dev/null; then sh "$here/scripts/alloy.sh" package rpm "$here/tests/alloy-parcel" || die "rpm"; else echo "skip rpm: no rpmbuild"; fi
  ;;
try)
  file=$(cd "$(dirname "$2")" && pwd -P)/$(basename "$2")
  export DEBIAN_FRONTEND=noninteractive
  case $file in
    *.deb) apt-get update -qq && apt-get install -y -qq --no-install-recommends "$file" xvfb dbus desktop-file-utils > /tmp/install.log 2>&1 ;;
    *.rpm) dnf install -y "$file" xorg-x11-server-Xvfb dbus-daemon desktop-file-utils > /tmp/install.log 2>&1 ;;
  esac || { tail -20 /tmp/install.log; die "it does not install"; }
  echo "ok   it installs"
  entry=/usr/share/applications/org.example.alloy_parcel.desktop
  desktop-file-validate "$entry" || die "the menu entry"
  grep -q "^MimeType=text/x-parcel;x-scheme-handler/alloy-parcel;" "$entry" || die "what it opens: $(cat "$entry")"
  [ -f /usr/share/icons/hicolor/scalable/apps/org.example.alloy_parcel.svg ] || die "the icon"
  echo "ok   its menu entry and icon"
  Xvfb :97 -screen 0 1024x768x24 > /dev/null 2>&1 & x=$!
  sleep 1
  program=$(sed -n 's/^Exec=\([^ ]*\).*/\1/p' "$entry")
  got=$(DISPLAY=:97 WEBKIT_DISABLE_SANDBOX_THIS_IS_DANGEROUS=1 timeout 60 dbus-run-session -- "$program" 2>&1)
  kill $x
  case $got in *"parcel 0.4.2 runs"*) echo "ok   it runs" ;; *) die "it does not run: $got" ;; esac
  case $file in *.deb) apt-get purge -y -qq alloy-parcel ;; *.rpm) dnf remove -y alloy-parcel ;; esac > /tmp/remove.log 2>&1 || { cat /tmp/remove.log; die "it is not removed"; }
  left=$(find /usr -name '*alloy[-_]parcel*' -not -path '/usr/share/doc/*')
  [ -z "$left" ] || die "it leaves $left"
  echo "ok   it is removed, and leaves nothing"
  echo "ALL OK"
  ;;
*) sed -n '2,7s/^# \{0,1\}//p' "$0" >&2; exit 2 ;;
esac
