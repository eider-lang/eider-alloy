# eider-alloy

Desktop apps with a web UI and a native [Eider](https://github.com/eider-lang/eider-lang) core, for Linux, macOS and Windows. In the
family of Tauri and Electron: the page runs in the system's webview, and what it may do is what your Eider code offers it.

**Early: a prototype, on Linux.** On macOS a first version runs, for those who build Eider there themselves
([what works](docs/macos.md)), and on Windows too ([what works](docs/on-windows.md)). The
[open issues](https://github.com/eider-lang/eider-alloy/issues) are the roadmap.
iOS and Android are not planned before 1.0.

```eider
import alloy

const WEB: List[u8] = comptime embed_dir("web")

export fn app_main() uses threads {
    let mut app = alloy.app("Hello", WEB)
    app.command("greet", |name: String| -> Result[String, String] {
        if name.len() == 0 { return Err(String.from("Type a name first.")) }
        Ok("Hello, {name}.")
    })
    app.run()
}
```

```ts
await alloy.invoke('greet', 'Ada') // "Hello, Ada."
await alloy.invoke('greet', 42)    // does not compile: the types come from the Eider code
```

New here? [docs/guide.md](docs/guide.md) goes from nothing to an app that updates itself. Coming from Tauri or Electron, or not sure:
[docs/compare.md](docs/compare.md), which also says when to choose something else.

## What works

- A window with a page that is packed into the program. Alloy is written in Eider, without C code of its own. The stripped example is 229 KB and uses the system's WebKitGTK:
  6.0 on GTK 4, or 4.1 on GTK 3 where that is what is installed. The app picks when it starts.
- Pages from React, Vue, Solid 2, Svelte, Preact, Lit, Angular or no framework at all, each tested in a real window, and hot reload
  from a Vite dev server: [docs/web.md](docs/web.md). Static exports of Next, Nuxt, SvelteKit, SolidStart and Astro too.
- Templates to start from, and a helper for each framework that shows a command's data, error and pending state.
- A strict Content-Security-Policy without any setting: a page runs only the app's own scripts, and reaches only what the app allows.
- Typed commands: arguments, answers and errors are Eider types, checked when a call arrives, and the build writes them as
  TypeScript, so that a page that disagrees with its backend does not compile. Also streams, events, cancelling with an
  `AbortSignal`, and binary data without JSON: [docs/commands.md](docs/commands.md).
- Several windows, with a title bar of your own if you like, and a word in whether one may close: [docs/windows.md](docs/windows.md).
- Menus, dialogs, the clipboard and dropped files: [docs/desktop.md](docs/desktop.md).
- Notices, the tray, links, one running app, settings, secrets, the theme and more: [docs/system.md](docs/system.md).
- Packages, signed updates that undo themselves, and reports of crashes: [docs/shipping.md](docs/shipping.md).
- The `alloy` command: templates, a development mode that follows the Eider code too, and a report of what each package can reach: [docs/tools.md](docs/tools.md).
- Tests in the real app, `alloy test`, and `ALLOY_TRACE=1`, which shows where a call spends its time: [docs/tools.md](docs/tools.md#tests).
- Extensions are ordinary Eider packages: [docs/extensions.md](docs/extensions.md).
- Handlers run beside each other and never on the UI thread, so a slow one freezes nothing.
- A handler that crashes rejects its call, and the app goes on.
- The page can call only registered commands, and cannot navigate away from the app. Other windows than the first can call only what they were granted.
- Files by names from the page, without a way out of their directory, and a build that stops when a package has come to reach more:
  [docs/security.md](docs/security.md).

## What is meant to make it better

Planned, not built; the reasons and sources are in [docs/research.md](docs/research.md).

- **The backend has limits too.** `alloy build` stops when a package has come to reach files, the network or C.
  Still to come: limits while the app runs. Tauri and Electron leave the backend unrestricted.
- **A pinned engine as an option** that renders the same everywhere, behind the interface that the system's engines use already.
- **TypeScript backends** on [eider-bao](https://github.com/eider-lang/eider-bao), for apps that come from Electron.

## Trying it

Needs Eider 0.11 (`install.sh` of [eider-lang](https://github.com/eider-lang/eider-lang)) and clang to build. To run, WebKitGTK 6.0 or 4.1:
`webkitgtk6.0` or `webkit2gtk4.1` on Fedora, `libwebkitgtk-6.0-4` or `libwebkit2gtk-4.1-0` on Debian and Ubuntu. No development packages.

```sh
curl -fsSL https://raw.githubusercontent.com/eider-lang/eider-alloy/main/install.sh | sh
alloy doctor
```

An app of your own, from a template (`html`, `react`, `vue`, `solid`, `svelte`, `preact` or `lit`):

```sh
alloy new react notes
cd notes && alloy dev
```

`ALLOY_CONSOLE=1` prints the page's console to the terminal.

## Developing

```sh
sh scripts/test.sh     # check every module, run tests/*.ei
sh scripts/templates.sh     # each template, so each framework, from `alloy new` to a real window; needs Node
sh scripts/web.sh      # what Vite, Angular and the static exports write, and hot reload; needs Node
sh scripts/tools.sh    # the alloy command
sh scripts/smoke.sh    # tests/smoke in a real window on a virtual display (Xvfb, dbus-run-session)
sh scripts/system.sh   # tests/system: the services of the desktop, against stand-ins and GNOME's keyring
sh scripts/storage.sh  # what apps store, and that it survives a kill
sh scripts/desktop.sh  # the same on a real desktop: a virtual machine with GNOME's window manager (hm)
```

A change is tested by adding to the test that already goes there. A new test is only for what none of them reaches, and one that another covers goes.

[docs/architecture.md](docs/architecture.md) says how the parts fit and why.

`VERSION` and `eider.toml` hold the version. Before 1.0 its MAJOR.MINOR is that of the Eider toolchain it goes with.

## Licence

Copyright 2026 klxdev. Licensed under the [Apache License, Version 2.0](LICENSE).
