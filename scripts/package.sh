#!/bin/sh
# Packages (alloy package) of the test app tests/alloy-parcel.
#
#   sh scripts/package.sh build <directory>   makes a .deb, and an .rpm where there is rpmbuild; on Windows an installer
#   sh scripts/package.sh try <file>          as root, on a system that may be thrown away: installs it, which has to bring WebKitGTK,
#                                             starts the app from its menu entry, and removes it. An installer for Windows
#                                             needs no administrator, but writes into the registry of the user
here=$(cd "$(dirname "$0")/.." && pwd -P)
# helps <what the app printed>: the program that it found beside it runs
helps() {
  found=$(echo "$1" | tr -d '\r' | sed -n 's/^beside //p')
  case $("$found" 2>&1) in "it helps"*) echo "ok   and finds the program beside it" ;; *) die "the program beside it: $1" ;; esac
}
die() { echo "FAIL $*"; exit 1; }
case $1 in
build)
  # What goes beside the app
  mkdir -p "$here/target/parcel"
  printf '#include <stdio.h>\nint main(void) { puts("it helps"); return 0; }\n' > "$here/target/parcel/helper.c"
  out=$here/target/parcel/parcel-helper; ! command -v cygpath > /dev/null || out=$out.exe
  ${CC:-clang} "$here/target/parcel/helper.c" -o "$out" || die "no C compiler"
  # With a backend in TypeScript too
  app=$here/target/parcel-app at=$here; ! command -v cygpath > /dev/null || at=$(cygpath -m "$here")
  rm -rf "$app" && cp -r "$here/tests/alloy-parcel" "$app" && echo 'backend = "backend/main.ts"' >> "$app/alloy.toml" && sed "s,\.\./\.\.\",$at\"," "$app/eider.toml" > "$app/new" && mv "$app/new" "$app/eider.toml" || exit 1
  mkdir -p "$2" && ALLOY_OUT=$(cd "$2" && pwd -P) && export ALLOY_OUT || exit 1
  if command -v cygpath > /dev/null; then
    ALLOY_OUT=$(cygpath -m "$ALLOY_OUT")
    signed=$ALLOY_OUT/signed.txt; rm -f "$signed"
    # Nobody's signature: it only says which files it was asked for.
    ALLOY_SIGN="echo %1>> \"$(cygpath -w "$signed")\"" sh "$here/scripts/alloy.sh" package exe "$app" || die "exe"
    [ "$(grep -c '^".*"' "$signed")" = 5 ] || die "the program, the two beside it, uninstaller and installer are signed: $(cat "$signed")"
    echo "ok   the program, the two beside it, its uninstaller and the installer are signed"
    exit
  fi
  sh "$here/scripts/alloy.sh" package deb "$app" || die "deb"
  # The .rpm is of the same app with a PNG alone, which is larger than any that menus look for.
  app=$here/target/parcel-png
  rm -rf "$app" && cp -r "$here/target/parcel-app" "$app" && sed -i '/^linux_icon/d' "$app/alloy.toml" || exit 1
  if command -v rpmbuild > /dev/null; then sh "$here/scripts/alloy.sh" package rpm "$app" || die "rpm"; else echo "skip rpm: no rpmbuild"; fi
  ;;
try)
  file=$(cd "$(dirname "$2")" && pwd -P)/$(basename "$2")
  if command -v cygpath > /dev/null; then
    export MSYS_NO_PATHCONV=1
    at="$(cygpath "$LOCALAPPDATA")/Programs/Alloy's parcel" program="$at/alloy-parcel-app.exe" helper="$at/parcel-helper.exe"
    link="$(cygpath "$APPDATA")/Microsoft/Windows/Start Menu/Programs/Alloy's parcel.lnk"
    classes='HKCU\Software\Classes' about='HKCU\Software\Microsoft\Windows\CurrentVersion\Uninstall\org.example.alloy_parcel'
    has() { if [ -n "$3" ]; then reg query "$1" /v "$3"; else reg query "$1" /ve; fi 2> /dev/null | grep -qF "$2" || die "$1 $3 is not $2: $(reg query "$1" 2>&1)"; }
    webview2() { sh "$here/scripts/alloy.sh" doctor | grep -o "^ok   WebView2.*"; }
    before=$(webview2)
    "$file" /S || die "it does not install: $?"
    [ -f "$program" ] && [ -f "$at/uninstall.exe" ] || die "it installs nothing: $(ls "$at" 2>&1)"
    echo "ok   it installs"
    if [ -z "$before" ]; then [ -n "$(webview2)" ] || die "it does not get WebView2"; echo "ok   it gets WebView2, which was missing"; fi
    [ -f "$link" ] || die "its entry in the start menu"
    has "$about" 0.4.2 DisplayVersion; has "$about" "Alloy's parcel" DisplayName
    opens="\"$(cygpath -w "$program")\" \"%1\""
    has "$classes\\alloy-parcel\\shell\\open\\command" "$opens"; has "$classes\\org.example.alloy_parcel.file\\shell\\open\\command" "$opens"
    reg query "$classes\\.md\\OpenWithProgids" /v org.example.alloy_parcel.file > /dev/null || die "the files that it opens"
    echo "ok   its entry in the start menu, and what it opens"
    works() {
      got=$(timeout 60 "$program" 2>&1)
      case $got in *"parcel 0.4.2 runs"*) echo "ok   $1" ;; *) die "$1: $got" ;; esac
      helps "$got"
      case $got in *"the backend runs"*) echo "ok   and its backend" ;; *) die "its backend: $got" ;; esac
    }
    works "it runs"
    # Another program in its place, which runs for a while
    running=
    for one in "$program" "$helper"; do
      cp "$(cygpath "$SYSTEMROOT")/System32/ping.exe" "$one" && { "$one" -n 60 127.0.0.1 > /dev/null & }
      running="$running $!"
    done
    : > "$at/alloy-parcel.exe" # what the app was before
    sleep 1
    "$file" /S || die "it does not install over a program that runs: $?"
    kill $running; wait $running 2> /dev/null
    [ ! -e "$at/alloy-parcel.exe" ] || die "the program by its old name is left"
    works "it installs over a program that runs"
    reg add 'HKCU\Software\Microsoft\Windows\CurrentVersion\Run' /v org.example.alloy_parcel /d x /f > /dev/null
    "$at/uninstall.exe" /S
    for i in $(seq 60); do [ -e "$at" ] || break; sleep 0.5; done # it goes on in a copy of itself
    sleep 1
    [ ! -e "$at" ] && [ ! -e "$link" ] || die "it leaves $(ls "$at" "$link" 2>&1)"
    left=$(reg query 'HKCU\Software' /s /f parcel 2>&1 | grep -E "^HKEY.*(Classes|Uninstall|CurrentVersion.Run)" | grep -v "Local Settings")
    [ -z "$left" ] || die "it leaves $left"
    echo "ok   it is removed, and leaves nothing"
    echo "ALL OK"
    exit
  fi
  export DEBIAN_FRONTEND=noninteractive
  case $file in
    *.deb) apt-get update -qq && apt-get install -y -qq --no-install-recommends "$file" xvfb dbus desktop-file-utils > /tmp/install.log 2>&1 ;;
    *.rpm) dnf install -y "$file" xorg-x11-server-Xvfb dbus-daemon desktop-file-utils > /tmp/install.log 2>&1 ;;
  esac || { tail -20 /tmp/install.log; die "it does not install"; }
  echo "ok   it installs"
  entry=/usr/share/applications/org.example.alloy_parcel.desktop
  desktop-file-validate "$entry" || die "the menu entry"
  grep -q "^MimeType=text/x-parcel;text/markdown;x-scheme-handler/alloy-parcel;" "$entry" || die "what it opens: $(cat "$entry")"
  case $file in
    *.deb) icon=icons/hicolor/scalable/apps/org.example.alloy_parcel.svg old=$(dpkg-deb -f "$file" Replaces) ;;
    *) icon=pixmaps/org.example.alloy_parcel.png old=$(rpm -qp --obsoletes "$file" | sed "s, <= 0.4.2$,,") ;;
  esac
  [ -f "/usr/share/$icon" ] || die "the icon"
  [ "$old" = alloy-parcel ] || die "the package that it replaces: $old"
  echo "ok   its menu entry and icon"
  Xvfb :97 -screen 0 1024x768x24 > /dev/null 2>&1 & x=$!
  sleep 1
  program=$(sed -n 's/^Exec=\([^ ]*\).*/\1/p' "$entry")
  got=$(DISPLAY=:97 WEBKIT_DISABLE_SANDBOX_THIS_IS_DANGEROUS=1 timeout 60 dbus-run-session -- "$program" 2>&1)
  kill $x
  case $got in *"parcel 0.4.2 runs"*) echo "ok   it runs" ;; *) die "it does not run: $got" ;; esac
  helps "$got"
  case $got in *"the backend runs"*) echo "ok   and its backend" ;; *) die "its backend: $got" ;; esac
  case $file in *.deb) apt-get purge -y -qq alloy-parcel-app ;; *.rpm) dnf remove -y alloy-parcel-app ;; esac > /tmp/remove.log 2>&1 || { cat /tmp/remove.log; die "it is not removed"; }
  left=$(find /usr -name '*alloy[-_]parcel*' -not -path '/usr/share/doc/*')
  [ -z "$left" ] || die "it leaves $left"
  echo "ok   it is removed, and leaves nothing"
  echo "ALL OK"
  ;;
*) sed -n '2,8s/^# \{0,1\}//p' "$0" >&2; exit 2 ;;
esac
