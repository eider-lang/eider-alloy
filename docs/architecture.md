# How Alloy works

```text
 page (webview's own process)      native host (main thread)        Eider (its own threads)
 alloy.invoke('greet', 'Ada')  ->  queue of messages            ->  App.run: a task per message
                                                                    router: which command, or refuse
 promise settles               <-  posted to the UI loop        <-  the handler's answer
```

| File | Language | What it does |
|---|---|---|
| `alloy.ei` | Eider | What apps use: `app`, `command`, `run`, `quit` |
| `router.ei` | Eider | From a message to the handler's answer; pure |
| `host.ei` | Eider | The only module that calls C |
| `native/alloy.h` | C | The contract every platform's host implements |
| `native/linux/host.c` | C | GTK 4 and WebKitGTK 6.0 |
| `js/bridge.js` | JavaScript | `window.alloy` |

## The engine

The page runs in the system's webview: WebKitGTK on Linux, and later WKWebView on macOS and WebView2 on Windows. Decided on
2026-12-26 ([#2](https://github.com/klxdev/eider-alloy/issues/2)). A pinned engine may come later as an option
([#42](https://github.com/klxdev/eider-alloy/issues/42)), so `native/alloy.h` has nothing in it that only one engine can do.

## Four rules

**The native host has `main` and the main thread.** Eider runs its own `main` on a thread of its runtime, never the
process's main thread (`ei_main` in eider-lang's `core/eider_rt.c`), and AppKit wants its UI on the main one. So an app is
an Eider *library* with `export fn app_main()`, and the host links it, as eider-bao does with JavaScriptCore.
Decided on 2026-12-26 ([#3](https://github.com/klxdev/eider-alloy/issues/3)); the `alloy` command is to hide the extra build step.

**No app code runs on the UI thread.** Messages go through a queue to Eider, and answers are posted back. A handler may
block for as long as it likes: the window goes on drawing, and other handlers go on answering.

**Eider pulls; C does not call back.** A C callback into Eider cannot carry the program's state
([eider-lang#289](https://github.com/klxdev/eider-lang/issues/289)). `App.run` asks for the next message instead, so an
app's state is ordinary Eider values.

**A page reaches only what the app names.** An unknown command is refused, the page and its frames cannot navigate away
from the app's own page, and new windows are refused. A handler that traps rejects that one call; the app goes on.

## Things to know

- Dropping the last handle of an Eider `Task` waits for it. `App.run` therefore keeps each handler's task until it has
  finished; without that, messages are answered one at a time.
- At the end the app waits for handlers that still run. One that never returns keeps the process alive.
- `embed_dir` packs the page into the program, so the example is one file, which needs GTK 4 and WebKitGTK from the system.

## Measured once

On a 4-CPU Linux container with a virtual display, before the code was cleaned up: 1,000 calls one after the other took
885 ms, and 10 MB of text went to Eider and back in 103 ms. The stripped `hello` is 188 KB. These are for orientation, not
a benchmark.
