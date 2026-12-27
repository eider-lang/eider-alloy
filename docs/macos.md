# macOS

A first version ([#28](https://github.com/klxdev/eider-alloy/issues/28)), for macOS 11 and later. The smoke test runs on macOS 15 with
Intel and on macOS 26 with Apple Silicon, with real keys. There is no Eider to download for macOS yet: build it from the source of
0.10.11 or later, as `.github/workflows/macos.yml` and `tests/macos/smoke.sh` do.

**Works:** `alloy build`; windows, also without a frame and filling the screen; the app's pages, commands, streams, events and binary data;
files and scopes; the clipboard; the menu bar, shortcuts and menus at the pointer; dialogs for files and messages.

**Written and not tested:** files dropped on a window.

**Not there yet:** the tray, notices, automatic updates, starting with the system, links that open the app, a second start that goes to the
first, and app bundles with a signature ([#34](https://github.com/klxdev/eider-alloy/issues/34)).

## What differs from Linux

- The app's name and Quit come first in the menu bar, and there is always an Edit menu: without it Cmd+C and Cmd+V would do nothing.
- While a menu is open or the user drags the edge of a window, commands wait.
- Escape closes a message only if it has a button called "Cancel".
- A scope follows no links at all below its directory, also none to a place inside it.
- The save dialog leaves `/private` out of a path: `/var/x` and `/private/var/x` are one file.
- A dialog for files has no choice of filters: a file that fits any of them can be chosen.
