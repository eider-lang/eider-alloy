# What works, and what is planned

The state of Alloy on Linux, in full. A first version runs on macOS ([macos.md](macos.md)) and on Windows ([on-windows.md](on-windows.md)).

## What works

- A window with a page that is packed into the program. Alloy is written in Eider, without C code of its own. The stripped example is about 560 KB and uses the system's WebKitGTK:
  6.0 on GTK 4, or 4.1 on GTK 3 where that is what is installed. The app picks when it starts.
- Pages from React, Vue, Solid 2, Svelte, Preact, Lit, Angular or no framework at all, each tested in a real window, and hot reload
  from a Vite dev server: [web.md](web.md). Static exports of Next, Nuxt, SvelteKit, SolidStart and Astro too.
- Templates to start from, and a helper for each framework that shows a command's data, error and pending state.
- A strict Content-Security-Policy without any setting: a page runs only the app's own scripts, and reaches only what the app allows.
- Typed commands: arguments, answers and errors are Eider types, checked when a call arrives, and the build writes them as
  TypeScript, so that a page that disagrees with its backend does not compile. Also streams, events, cancelling with an
  `AbortSignal`, and binary data without JSON: [commands.md](commands.md).
- Commands, streams, events, windows, menus and dialogs in TypeScript, in a process that reaches only the app's own directories unless you say more; on Linux and macOS: [typescript.md](typescript.md).
- Several windows, with a title bar of your own if you like, and a word in whether one may close: [windows.md](windows.md).
- Menus, dialogs, the clipboard and dropped files: [desktop.md](desktop.md).
- Notices, the tray, links, one running app, settings, secrets, the theme and more: [system.md](system.md).
- Packages, signed updates that undo themselves, and reports of crashes: [shipping.md](shipping.md).
- The `alloy` command: templates, a development mode that follows the Eider code too, and a report of what each package can reach: [tools.md](tools.md).
- Tests in the real app, `alloy test`, and `ALLOY_TRACE=1`, which shows where a call spends its time: [tools.md](tools.md#tests).
- Extensions are ordinary Eider packages: [extensions.md](extensions.md).
- Handlers run beside each other and never on the UI thread, so a slow one freezes nothing.
- A handler that crashes rejects its call, and the app goes on.
- The page can call only registered commands, and cannot navigate away from the app. Other windows than the first can call only what they were granted.
- Files by names from the page, without a way out of their directory, and a build that stops when a package has come to reach more:
  [security.md](security.md).

## What is meant to make it better

Planned, not built; the reasons and sources are in [research.md](research.md).

- **The backend has limits too.** `alloy build` stops when a package has come to reach files, the network or C.
  Still to come: limits while the app runs. Tauri and Electron leave the backend unrestricted.
- **A pinned engine as an option** that renders the same everywhere, behind the interface that the system's engines use already.
- **More for backends in TypeScript**, for apps that come from Electron: the tray, notices and the clipboard, and Windows, the system.
