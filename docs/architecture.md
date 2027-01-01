# How Alloy works

```text
 page (webview's own process)      main thread                     tasks (Eider's threads)
 alloy.invoke('greet', 'Ada')  ->  App.run: turn, event        ->  a task per call
                                  session: who asks, what waits   command: check, run, encode
 promise settles               <-  answer                      <-  the handler's answer, over a channel
```

All of it is Eider, except the few lines of JavaScript that the page sees. There is no C code.

| File | What it does |
|---|---|
| `alloy.ei` | What apps use: `app`, `command`, `run`, `quit` |
| `command.ei` | From a command's JSON to its handler and back, and the TypeScript for all of them; pure |
| `types.ei` | An Eider type as TypeScript; pure |
| `session.ei` | The conversation with the page: calls, streams, events, cancelling. Knows no engine, so `tests/session.ei` tests it without a window |
| `assets.ei` | Which file answers an address; pure |
| `policy.ei`, `sha256.ei` | The Content-Security-Policy that goes with a file; pure |
| `engine.ei` | The interface that every rendering engine implements |
| `host.ei` | The process and what the core needs of the system before there is a window: files, time, starting again. On Linux it is GLib |
| `freedesktop.ei` | The app among the others on a Linux desktop: running once, the tray, sleep, dark mode, shortcuts. From D-Bus to plain values |
| `system.ei` | What the desktop offers: notices, theme, keyring, and the app's directories and settings |
| `bus.ei`, `variant.ei`, `tray.ei` | D-Bus and its values as text, and the tray icon's protocol |
| `webkitgtk.ei` | WebKitGTK on GTK 4 and GTK 3, and the choice between them |
| `gtk.ei` | Menus, dialogs, the clipboard and dropped files on both |
| `update.ei`, `patch.ei`, `updater.ei` | New versions: the signed list, patches, and putting one in place or back |
| `backend.ei` | Commands in TypeScript: runs bao, talks to it, and starts it again. `winchild.ei` is what it does on Windows, `js/backend.ts` the other end, and `tool/bao.ei` makes the script |
| `report.ei` | What went wrong, in a file |
| `scope.ei` | Files below one directory, by names from a page |
| `clib.ei` | What those that call C share; `scripts/symbols.sh` lists what they call in `eider.toml` |
| `menu.ei`, `dialog.ei` | Menus and dialogs as values; pure |
| `js/bridge.js` | `window.alloy` |

## Engines

The page runs in the system's webview (decided on 2026-12-26, [#2](https://github.com/eider-lang/eider-alloy/issues/2)), behind an
interface, the trait `Engine` of `engine.ei`: open a window, take a turn of the UI, give the next event, answer a message, answer a
request. `alloy.ei` knows no toolkit, an engine knows nothing of commands, and an app does not see which engine it got.

What a system has to have for Alloy is an engine, its part of `host.ei` and `system.ei`, and a module like `freedesktop.ei`. Of these
`alloy.ei` names an engine in one place, where it loads it. `scope.ei`, `update.ei` and `updater.ei` call the system by themselves.

One program works with several. It takes one when it starts, by what is installed:

| Engine | System | State |
|---|---|---|
| `webkitgtk-6.0` | Linux, GTK 4 | works; preferred |
| `webkit2gtk-4.1` | Linux, GTK 3 | works; when 6.0 is not installed |
| WKWebView | macOS | first version ([macos.md](macos.md), [#28](https://github.com/eider-lang/eider-alloy/issues/28)) |
| WebView2 | Windows | first version ([on-windows.md](on-windows.md), [#29](https://github.com/eider-lang/eider-alloy/issues/29)) |
| A pinned engine | all | [#42](https://github.com/eider-lang/eider-alloy/issues/42) |

A program is not linked with GTK or WebKit. `webkitgtk.ei` opens the library of the engine it takes, and each function is looked up at
its first call, so one program serves GTK 4 and GTK 3, which cannot share a process, and building it needs neither. An engine
whose libraries are missing is passed over. One that loads and then cannot start ends the app with the reason: after that it is too
late for another in the same process. `ALLOY_ENGINE=<name>` forces one, and `ALLOY_ENGINE_LOG=1` prints what was tried.

`LD_BIND_NOW=1` in the environment asks for all functions at the start, and such a program then does not start.

## Four rules

**`app_main` is on the process's main thread.** AppKit wants its UI there, and Eider runs its own `main` on a thread of its runtime
(`ei_main` in eider-lang's `core/eider_rt.c`). So an app is an Eider *library* with `export fn app_main()`, and `alloy build` (tool/build.ei)
links it with `start` of `alloy.ei` as the program's `main`. Until 2026-12-26 a host in C did this
([#3](https://github.com/eider-lang/eider-alloy/issues/3)); now Eider does all of it, as the maintainer asked.

**No handler runs on the UI thread.** Each has a task, and so has the search for files. A handler may block for as long as it likes: the
window goes on drawing, and other handlers go on answering. What `app_main` does before `run` is on the main thread, but there is no
window yet.

**Callbacks from C only take notes.** GTK calls `export fn`s of `webkitgtk.ei`. Such a function sees its arguments and nothing of the
program ([eider-lang#289](https://github.com/eider-lang/eider-lang/issues/289)), so it puts what it got into a queue, and `App.run` takes it
out on the same thread. An app's state is ordinary Eider values.

**A page reaches only what the app names.** An unknown command is refused, the page and its frames cannot navigate away
from the app's own page, and new windows are refused. A handler that traps rejects that one call; the app goes on.

## Things to know

- Dropping the last handle of an Eider `Task` waits for it. `App.run` therefore keeps each handler's task until it has
  finished; without that, messages are answered one at a time.
- At the end handlers that still run are cancelled and have two seconds. Then the process ends without them.
- Each window has a session of its own, with its own secret. It outlives the window until the window's last handler has ended, because
  dropping a task waits for it.
- Nothing about window managers shows on a bare virtual display. `scripts/desktop.sh` runs the smoke test in a virtual machine under
  Mutter, with a pointer and a keyboard; run it after a change to windows. CI does not.
- **The page always asks first.** Values of a stream and events wait in the app until the page asks for them, so nothing is evaluated
  as script in the page. A page that reads slowly makes the sender wait: 1,024 values may be on their way for each stream, and
  1,024 events.
- Every message carries a secret that is random for each run, and that only the bridge in the top page knows. A frame can reach
  WebKit's message handler too, and is refused. `session.ei` describes the messages.
- The build runs the app's program once, up to `app.run()`, to get its TypeScript.
- The compiler cannot check the `extern "c"` declarations of `webkitgtk.ei` against GTK's headers. A wrong one shows only when it is
  called, so everything in that file has to be used by `scripts/smoke.sh`.
- `embed_dir` packs the page into the program, so the example is one file, which needs WebKitGTK from the system.

## Measured once

On a 4-CPU Linux container with a virtual display, before the code was cleaned up: 1,000 calls one after the other took
885 ms, and 10 MB of text went to Eider and back in 103 ms. The stripped `hello` was 188 KB then, with one engine. These are for orientation, not
a benchmark. Eider in place of the C host changed neither beyond the noise (1,000 calls in 690 to 1,250 ms with both); `hello` was 229 KB when that was measured, and is about 530 KB built with Eider 0.11.2.
