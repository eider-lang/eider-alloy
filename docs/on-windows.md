# Windows

A first version ([#29](https://github.com/eider-lang/eider-alloy/issues/29)), for Windows 10 and 11 with WebView2, which Windows 11 has. It is tested on Windows 11 with an x86-64
processor. [Install it](tools.md#install) from a shell such as Git's (`winget install Git.Git`), after Eider, in PowerShell:

```powershell
irm https://github.com/eider-lang/eider-lang/releases/latest/download/install.ps1 -OutFile install.ps1
powershell -ExecutionPolicy Bypass -File install.ps1 -Toolchain
```

Eider brings its own clang, LLVM-MinGW, which Alloy uses as well; one in your PATH comes first. `alloy doctor` says what is missing, and `alloy doctor --install` gets it.

**Works:** `alloy new`, `build`, `run`, `dev`, `test`, `caps`, `release` and `package exe`, an installer ([shipping.md](shipping.md#windows)); windows, commands, streams, events and binary data; files and scopes; the clipboard; the menu bar, shortcuts
and menus at the pointer; dialogs for files and messages; files dropped on a window and dragged out of one; windows above all others, clear or blurred; a badge and progress on the button in the taskbar; updates; settings, secrets, links that open the app, starting with the login, and a second
start that goes to the first; light and dark, sleep and lock.

**Written and not tested:** what a notice and the icon in the tray look like, and a click on a notice: no test looks at them.

The program is one file, which can also be given away as it is. Windows warns of one that is not signed.

## What differs from Linux

- The page is Chromium's, not WebKit's.
- A program has the icon of `alloy.toml`, a PNG of at most 1024 pixels, and its name and version, in itself.
- A scope follows no links at all below its directory, junctions included, and takes no names that Windows reads as something else: `con`, `a.txt:x`, `a.txt.`, or any with a `\`.
- A notice has no buttons of its own, and one of an app is shown at a time.
- A secret has at most 2560 bytes.
- A program that runs cannot be replaced, so `updates.install` gives it the name `<program>.old` first.

## Its tests

The scripts are those of the other systems. `tests/windows/desk.c` starts the app on a desktop, and with a clipboard, of its own, and is the user there. With `DESK_SHARED="env DESK_REAL=<directory>"` it takes yours, moves the pointer, and leaves pictures in the directory.

```sh
sh scripts/test.sh && sh scripts/smoke.sh && sh scripts/system.sh && sh scripts/storage.sh && sh scripts/updates.sh && sh scripts/tools.sh
```
