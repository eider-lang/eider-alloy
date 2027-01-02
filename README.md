# eider-alloy

**Desktop apps with a web page as the interface and a native [Eider](https://github.com/eider-lang/eider-lang) core, for Linux, macOS and
Windows.** In the family of Tauri and Electron: the page runs in the system's webview, and what it may do is what your Eider code offers it.

[Guide](docs/guide.md) · [Coming from Tauri or Electron](docs/compare.md) · [Security](docs/security.md) · [What works](docs/reference.md)

> [!WARNING]
> **Alpha.** It runs on Linux, macOS with Apple silicon ([what works](docs/macos.md)) and Windows ([what works](docs/on-windows.md)), and each
> change is tested on all three; Linux has had the most use. Like Eider it is young, and releases can break your
> code. The [open issues](https://github.com/eider-lang/eider-alloy/issues) are the roadmap. iOS and Android are not planned before 1.0.

- **Small programs.** The page is packed into the program and shown by the system's web engine, so no browser is shipped. The example is
  about 560 KB.
- **Commands with types.** A page calls Eider functions. The build writes their types as TypeScript, so a page that disagrees with its
  backend does not compile.
- **Or commands, windows, menus, notices and the tray in TypeScript**, with Node's modules, in a process that reaches only the app's own directories unless you say more: [typescript.md](docs/typescript.md).
- **A closed page.** It runs only the app's own scripts, calls only registered commands and cannot leave the app, without any setting.
- **Your framework, or none.** React, Vue, Solid 2, Svelte, Preact, Lit and Angular are each tested in a real window, with hot reload.
- **It keeps running.** Handlers run beside each other and never on the UI thread. One that crashes rejects its call, and the app goes on.
- **The desktop around it.** Several windows, menus, dialogs, notices, the tray, settings, secrets, packages and signed updates.

## Get started

From nothing to an open window, on Linux and macOS:

```sh
curl -fsSL https://raw.githubusercontent.com/eider-lang/eider-alloy/main/install.sh | sh && export PATH="$HOME/.local/bin:$PATH"
alloy new html hello       # or react, vue, solid, svelte, preact, lit; with --typescript its commands are in TypeScript
cd hello && alloy dev      # opens the app and follows your changes
```

The first line builds `alloy` on your machine and puts it into `~/.local/bin`. It asks before it installs what is missing: Eider, clang and the system's web engine. `| sh -s -- --deps` does
not ask. A new Ubuntu has no curl yet: `sudo apt install curl`. [Windows](docs/on-windows.md) needs Eider first. Later, `alloy doctor` says what is missing. If you have [mise](https://mise.jdx.dev), get Eider with it before:
`mise use -g github:eider-lang/eider-lang`; with `--minimum-release-age 0s` also a version of today.

`alloy build` then makes `target/hello`, a single program.

`ALLOY_CONSOLE=1` prints the page's console to the terminal.

## Example

The whole backend of an app, `main.ei`. The page is the directory `web`:

```rust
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

The page calls it by name:

```ts
await alloy.invoke('greet', 'Ada') // "Hello, Ada."
await alloy.invoke('greet', 42)    // does not compile: the types come from the Eider code
```

## Documentation

| Page | Contents |
|---|---|
| [guide.md](docs/guide.md) | from nothing to an app that updates itself |
| [compare.md](docs/compare.md) | coming from Tauri or Electron, and when to choose something else |
| [commands.md](docs/commands.md) | commands, streams, events, cancelling, binary data |
| [typescript.md](docs/typescript.md) | commands in TypeScript: what they may reach, and what they cost |
| [from-electron.md](docs/from-electron.md) | moving an Electron app, with a real one as an example |
| [web.md](docs/web.md) | web frameworks, hot reload, static exports of Next, Nuxt, SvelteKit, SolidStart and Astro |
| [windows.md](docs/windows.md), [desktop.md](docs/desktop.md), [system.md](docs/system.md) | windows; menus, dialogs, the clipboard and files; notices, the tray, settings and secrets |
| [security.md](docs/security.md) | what Alloy protects from what, and what it does not stop |
| [shipping.md](docs/shipping.md) | packages, signed updates, crash reports |
| [tools.md](docs/tools.md), [extensions.md](docs/extensions.md) | the `alloy` command and tests in the real app; extensions |
| [reference.md](docs/reference.md) | everything that works, and what is planned |

## Limits

- **The backend is not confined while the app runs.** `alloy build` stops when a package has come to reach files, the network or C; limits at
  run time are planned. [What Alloy does not stop](docs/security.md#what-alloy-does-not-stop) has the rest.
- **The page looks as the system's engine shows it.** A pinned engine that renders the same everywhere is planned, not built.
- **The core is Eider.** Commands and most of the desktop can be in TypeScript, but not the first window, secrets and updates, and nothing of it on Windows on ARM. That adds about 30 MB to a package.
- [When not to choose Alloy](docs/compare.md#when-not-to-choose-alloy) is the honest list for a decision.

## Development

```sh
sh scripts/test.sh     # check every module, run tests/*.ei
sh scripts/smoke.sh    # tests/smoke in a real window on a virtual display (Xvfb, dbus-run-session)
```

The other test scripts are in [docs/development.md](docs/development.md). [docs/architecture.md](docs/architecture.md) says how the parts
fit and why.

## License

Copyright 2026 klxdev. Licensed under the [Apache License, Version 2.0](LICENSE).
