#!/bin/sh
# The smoke test on a real desktop: in a virtual machine of Harbormaster (`hm`), with GNOME's window manager, a
# pointer and a keyboard, as an ordinary user and with WebKit's sandbox.
#
#   sh scripts/desktop.sh [machine]     default eider-alloy-desktop
#
# The machine, once:
#   hm run --vm --name eider-alloy-desktop --size medium --disk 30G ubuntu:24.04
#   sh scripts/desktop.sh --prepare
vm=eider-alloy-desktop
here=$(cd "$(dirname "$0")/.." && pwd -P)
command -v hm > /dev/null || { echo "desktop.sh: needs hm" >&2; exit 2; }
if [ "$1" = --prepare ]; then
  shift
  hm exec "${1:-$vm}" -- sh -ec '
    export DEBIAN_FRONTEND=noninteractive
    apt-get update -qq
    apt-get install -y -qq --no-install-recommends mutter xvfb xdotool xclip x11-utils python3-gi gir1.2-gtk-3.0 gnome-keyring dbus dbus-x11 libwebkitgtk-6.0-4 libwebkit2gtk-4.1-0 \
      at-spi2-core bubblewrap xdg-dbus-proxy clang lld git curl ca-certificates minisign diffutils adwaita-icon-theme fonts-dejavu-core gsettings-desktop-schemas
    # A link into /proc, which the sandbox of WebKit cannot mount.
    if [ -L /etc/resolv.conf ]; then cat /etc/resolv.conf > /etc/resolv.new; mv /etc/resolv.new /etc/resolv.conf; fi
    id test > /dev/null 2>&1 || useradd -m test'
  exit
fi
vm=${1:-$vm}
T=$(mktemp -d)
trap 'rm -rf "$T"' EXIT
# The checkout as it is, with what is not committed, and the toolchain of this machine.
(cd "$here" && git ls-files -co --exclude-standard | while read -r f; do [ -f "$f" ] && echo "$f"; done | tar -czf "$T/alloy.tgz" -T -) || exit 1
. "$here/scripts/env.sh"
hm exec "$vm" -- rm -rf /home/test/alloy /home/test/alloy.tgz || exit 1
hm cp "$T/alloy.tgz" "$vm:/home/test/alloy.tgz" || exit 1
if ! hm exec "$vm" -- test -d "/home/test/.eider/toolchains/$theirs"; then
  tar -C "$HOME" -czf "$T/eider.tgz" ".eider/toolchains/$theirs" && hm cp "$T/eider.tgz" "$vm:/home/test/eider.tgz" || exit 1
  hm exec "$vm" -- sh -c 'cd /home/test && tar -xzf eider.tgz && chown -R test: .eider && rm eider.tgz' || exit 1
fi
hm exec "$vm" -- sh -c 'mkdir /home/test/alloy && cd /home/test/alloy && tar -xzf ../alloy.tgz && chown -R test: . && rm ../alloy.tgz'
hm exec "$vm" -- runuser -u test -- sh -c 'cd /home/test/alloy && export HOME=/home/test EIDER_TOOLCHAIN=/home/test/.eider/toolchains/$0 PATH=/home/test/.eider/toolchains/$0/bin:$PATH && ALLOY_WM="mutter --x11" sh scripts/smoke.sh && sh scripts/system.sh' "$theirs"
