# What the others do, and where Alloy can be better

Read in December 2026. *Docs* means the project's own documentation; *measured* means a third party's
benchmark; *reported* means a blog or a search summary that we did not check further.

## The field

| | UI engine | Backend | What stands out | What hurts |
|---|---|---|---|---|
| **Electron** 45 | Its own Chromium | Node.js | The most mature; the same rendering everywhere; the widest API | Size; a new major every 8 weeks, three supported; security is a 20-item checklist for the author; no built-in updater on Linux |
| **Tauri** 2 (3 in alpha) | The system's webview; CEF in the 3.0 alphas | Rust | Small; per-window permissions for the page; signed updates | Three engines to test; Linux graphics trouble; the updater docs describe whole bundles only and no automatic rollback |
| **Wails** 3 | The system's webview | Go | GTK 4 on Linux (reported); stable since October 2026 (reported) | We could not read its docs (HTTP 403), so check before quoting |
| **Electrobun** | The system's webview, or CEF | Bun | Typed RPC; small binary patches with rollback | Carries Bun, so it is large on disk; last in the one comparison below |
| **Deno Desktop** (Deno 2.9) | The system's webview, or CEF | Deno | Builds for all three systems from one; binary patches; rolls back when a launch fails | Young: "not ready for complex production applications yet" (Better Stack) |
| **Neutralino** | The system's webview | Any, over a WebSocket | Tiny, no compiler | A thin native API |
| **Flutter, Slint, GPUI, Avalonia, Qt** | Their own renderers | Dart, Rust, C#, C++ | Fast, the same everywhere, the least memory | No HTML, CSS or npm: a different audience |

Alloy belongs with the first five: a web UI with a native core.

## What the numbers say

- **Better Stack** ([July 2026](https://betterstack.com/community/guides/scaling-nodejs/tauri-vs-electron-vs-deno-vs-electrobun/)),
  one screen recorder built four times, on macOS only:

  | | Size | Start (median of 10) | Idle memory |
  |---|---|---|---|
  | Tauri | 57 MB | 311 ms | 109 MB |
  | Deno Desktop | 111 MB | 242 ms | 98 MB |
  | Electron | 323 MB | 273 ms | 128 MB |
  | Electrobun (with Chromium) | 418 MB | 773 ms | 208 MB |

- **mizugeeks** ([August 2026](https://zenn.dev/mizugeeks/articles/1019cf2353d343?locale=en)), peak memory on a Mac mini:
  Tauri beats Electron on an image gallery (336 against 543 MB) and loses on a canvas (661 against 503 MB)
  and on everything at once (739 against 512 MB).

So a system webview reliably saves **disk**. It does not reliably save start time or memory. Alloy must not
claim either until it has measured it (the benchmark issue), and "smaller than Electron" is no advantage
over Tauri. Where Alloy can win is below.

## Gaps worth filling

1. **Nobody limits the backend.** Tauri's permissions govern what the *page* may ask for, and its docs list what
   they do not cover: "Malicious or insecure Rust code", too lax scopes, supply chain attacks
   ([docs](https://v2.tauri.app/security/capabilities/)). Electron's checklist has no way to restrict the main process
   ([docs](https://www.electronjs.org/docs/latest/tutorial/security)). Eider's compiler already knows which package can
   reach the files, the network or C, and refuses a dependency that was not granted it. Alloy can show that for a whole
   app and stop a release in which it grew.
2. **Handlers can freeze the window.** Electron's docs: "Under no circumstances should you block this process and the
   UI thread" ([docs](https://www.electronjs.org/docs/latest/tutorial/performance)). In Alloy no app code runs on
   the UI thread, so there is no rule to remember. The prototype works this way.
3. **IPC is untyped, or typed by hand.** Electron's channels are arbitrary strings; the Tauri pages we read show
   hand-written TypeScript types and mention no generator ([docs](https://v2.tauri.app/develop/calling-rust/)).
   Eider types can produce the TypeScript, so that a mismatch fails the build.
4. **Updates.** Small patches, on all three systems, signed, that undo themselves when the new version does not
   start: Deno Desktop and Electrobun describe most of this, Tauri and Electron do not. Electron has nothing for Linux
   ([docs](https://www.electronjs.org/docs/latest/api/auto-updater)).
5. **Linux comes last.** Tauri's own page lists blank windows, flicker and crashes on resize, mostly with NVIDIA, and leaves
   the workarounds to the app ([docs](https://v2.tauri.app/develop/debug/linux-graphics/)). One user measured
   GTK 3's webview at 60 fps and GTK 4's at 120 on the same screen
   ([reported](https://blog.crstian.me/en/post/2026-11-10-wails-vs-tauri-linux/)). Tauri's move to GTK 4 is
   [open](https://github.com/tauri-apps/tauri/pull/14684): it breaks APIs and waits for several other packages. Alloy prefers
   GTK 4, falls back to GTK 3, and can detect and work around the known faults itself.
6. **Rendering differs or is heavy; pick one for ever.** An app should start on the system's webview and move to a pinned
   engine without changing its code. Tauri's alphas, Deno and Electrobun go this way too, so this is keeping up.
7. **Moving from Electron means a rewrite in another language.** Deno and Electrobun have JavaScript backends but not Eider's
   limits. [eider-bao](https://github.com/eider-lang/eider-bao) runs Node-style TypeScript and could be an Alloy backend.
8. **Testing a real app on macOS is awkward.** There is no WKWebView driver; Tauri needs a plugin inside the app
   ([docs](https://v2.tauri.app/develop/tests/webdriver/)); Electron keeps no test tool of its own
   ([docs](https://www.electronjs.org/docs/latest/tutorial/automated-testing)).

## What Alloy starts behind on

- **Eider runs on Linux only.** macOS is written but untested ([eider-lang#206](https://github.com/eider-lang/eider-lang/issues/206)), and
  the C core refuses to compile on Windows. The other frameworks have had all three for years. This is the
  largest risk to the project, and it is not in this repository.
- No ecosystem: no plugins, no users, few Eider programmers.
- eider-bao is Linux only too.

## The engines underneath

| | Linux | macOS | Windows |
|---|---|---|---|
| Engine | WebKitGTK 6.0 on GTK 4 | WKWebView | WebView2 (Chromium) |
| Who updates it | The distribution | The system | Microsoft (Evergreen); a fixed version is over 250 MB |
| Its language | C | Objective-C | COM |
| UI thread | The thread of GTK | The main thread | A single-threaded apartment with a message pump; no nested loops in a callback |
| Test driver | WebKitWebDriver (to check) | None | Edge WebDriver, of the runtime's version |

Windows: [distribution](https://learn.microsoft.com/en-us/microsoft-edge/webview2/concepts/distribution),
[threads](https://learn.microsoft.com/en-us/microsoft-edge/webview2/concepts/threading-model),
[tests](https://learn.microsoft.com/en-us/microsoft-edge/webview2/how-to/webdriver). Apple's pages could not be read by
our tools; the WKWebView column is from general knowledge and is to be checked in the macOS issue.
