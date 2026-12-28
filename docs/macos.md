# macOS

A first version ([#28](https://github.com/klxdev/eider-alloy/issues/28)), for macOS 11 and later. The smoke test runs on macOS 15 with
Intel and on macOS 26 with Apple Silicon, with real keys. There is no Eider to download for macOS yet: build it from the source of
0.10.11 or later, as `.github/workflows/macos.yml` and `tests/macos/smoke.sh` do.

**Works:** `alloy build`; `alloy package app` and `dmg` ([shipping.md](shipping.md#macos)); windows, also without a frame and filling the screen; the app's pages, commands, streams, events and binary data;
files and scopes; the clipboard; the menu bar, shortcuts and menus at the pointer; dialogs for files and messages;
links and files that open the app, a second start that goes to the first, and the icon in the menu bar (`app.tray`).

**Written and not tested:** files dropped on a window; notices, of which the tests see only that the user is asked. macOS 26 refuses them to an app without a certificate on GitHub's machines.

**Not there yet:** automatic updates, starting with the system, what `on_system` and `theme` tell, secrets, shortcuts while another app is in front.

## What differs from Linux

- Links, notices and running once need an app from `alloy package`: macOS has none of them for a program without a bundle.
- `links` and `files` of `alloy.toml` go into the bundle, and macOS learns them when the app lies in a folder such as Applications, not in a temporary one. `open_links` makes the app the first
  choice for its links.
- Files and links that come together reach `on_opened` in one call for each kind. Other words of a second start are lost.
- A click on the icon in the menu bar opens its menu. `"tray"` comes only from an icon without one. The icon is a file, or the name of one of Apple's symbols such as `envelope`; a file whose name ends
  in `Template.png` takes the colour of the bar. With neither, the title is shown.
- The first notice asks the user whether the app may show them, and `notify` waits for the answer.
- The app's name and Quit come first in the menu bar, and there is always an Edit menu: without it Cmd+C and Cmd+V would do nothing.
- While a menu is open or the user drags the edge of a window, commands wait.
- Escape closes a message only if it has a button called "Cancel".
- A scope follows no links at all below its directory, also none to a place inside it.
- The save dialog leaves `/private` out of a path: `/var/x` and `/private/var/x` are one file.
- A dialog for files has no choice of filters: a file that fits any of them can be chosen.
