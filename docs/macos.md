# macOS

A first version ([#28](https://github.com/eider-lang/eider-alloy/issues/28)), for macOS 11 and later on Apple silicon. Intel Macs are not supported. The smoke test runs on macOS 15 and 27
and 26, with real keys and a real pointer. It needs Eider 0.11.5 or a later 0.11, with [mise](https://mise.jdx.dev):

```sh
mise use -g github:eider-lang/eider-lang
```

mise offers a release about a day after it is made; `--minimum-release-age 0s` gets it at once. Or without mise:

```sh
curl -fsSL https://raw.githubusercontent.com/eider-lang/eider-lang/v0.11.5/install.sh | sh -s -- --toolchain-version 0.11
```

**Build apps again that Eider 0.11.0 or 0.11.1 has built for macOS.** With those a program can end without a word, rarely, when one of its threads ends
([eider-lang#311](https://github.com/eider-lang/eider-lang/issues/311)).

**Works:** `alloy build`; `alloy package app` and `dmg` ([shipping.md](shipping.md#macos)); windows, also without a frame and filling the screen; the app's pages, commands, streams, events and binary data;
files and scopes; the clipboard; files dropped on a window and dragged out of one; windows above all others, clear or blurred; a badge and progress on the icon in the Dock; the menu bar, shortcuts and menus at the pointer; dialogs for files and messages;
links and files that open the app, a second start that goes to the first, and the icon in the menu bar (`app.tray`);
updates ([shipping.md](shipping.md#updates)); the theme, the language, the battery, keeping awake, starting with the login, secrets, and shortcuts while another app is in front.

**Written and not tested:** what `on_system` tells of sleep and of the lock; notices, of which the tests see only that the user is asked. GitHub's machines never show that question, so nobody can answer it there.

## What differs from Linux

- Links, notices and running once need an app from `alloy package`: macOS has none of them for a program without a bundle.
- `links` and `files` of `alloy.toml` go into the bundle, and macOS learns them when the app lies in a folder such as Applications, not in a temporary one. `open_links` makes the app the first
  choice for its links.
- Files and links that come together reach `on_opened` in one call for each kind. Other words of a second start are lost.
- A click on the icon in the menu bar opens its menu. `"tray"` comes only from an icon without one. The icon is a file, or the name of one of Apple's symbols such as `envelope`; a file whose name ends
  in `Template.png` takes the colour of the bar. With neither, the title is shown.
- The first notice asks the user whether the app may show them, and `notify` waits for the answer.
- The app's name and Quit come first in the menu bar, and there is always an Edit menu: without it Cmd+C and Cmd+V would do nothing.
- Windows and pages follow the light or dark theme by themselves.
- Secrets are in the user's keychain. For an app that is signed for no one, macOS asks the user again after each update whether it may read them; with a certificate it does not.
- `autostart` writes a file into `~/Library/LaunchAgents`, and the user can turn it off under Login Items in the settings.
- `app.shortcut` takes the keys at once, without asking the user. `CTRL` is Control there, and `LOGO` or `CMD` is Command. A letter stands for the place that it has on a US keyboard. When another program has the
  keys, that is said on the standard error.
- While a menu is open or the user drags the edge of a window, commands wait.
- Escape closes a message only if it has a button called "Cancel".
- A scope follows no links at all below its directory, also none to a place inside it.
- The save dialog leaves `/private` out of a path: `/var/x` and `/private/var/x` are one file.
- A dialog for files has no choice of filters: a file that fits any of them can be chosen.
