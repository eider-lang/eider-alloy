# Coming from Tauri or Electron, and when to stay there

## When not to choose Alloy

- **Your users have an Intel Mac, or Windows on ARM and a core in TypeScript.** Alloy runs on Linux, [macOS](macos.md) with Apple silicon and [Windows](on-windows.md), and every change is tested on all three, but the last two are younger: their pages say what nobody has tried yet.
- **You need phones.** Tauri has them; Alloy does not plan them before 1.0.
- **The page must look the same everywhere.** Electron brings its own Chromium. Alloy, like Tauri, shows the page in the system's engine.
- **You need a plugin that exists.** Both others have years of them. Alloy has one, an example.
- **You want something settled.** Alloy is young, has few users, and changes between releases; the changelog says what breaks.
- **Your team knows JavaScript or Rust and does not want another language.** Commands and most of the desktop can be in [TypeScript](typescript.md), but the first window, secrets and updates are in Eider.
- **It has to be accessible, and proven so.** The page is as accessible as the system's engine makes it; `alloy test` finds [the usual mistakes](tools.md#can-everyone-use-it) in it, but nobody has tested Alloy with a screen reader.

## What corresponds to what

| | Electron | Tauri 2 | Alloy |
|---|---|---|---|
| The core | JavaScript in Node | Rust | Eider; commands also in [TypeScript](typescript.md), confined to the app's own directories |
| Page to core | `ipcRenderer.invoke`, `ipcMain.handle` | `invoke`, `#[tauri::command]` | `alloy.invoke`, `app.command` |
| What the page may call | what the preload script exposes | capabilities and permissions | the registered commands; `app.grant` for other windows |
| Types for the page | by hand | by hand, or a package | written by the build |
| Core to page | `webContents.send` | `emit`, channels | events and streams: [commands.md](commands.md) |
| Windows | `BrowserWindow` | `WebviewWindow` | `app.windows().open`: [windows.md](windows.md) |
| Menus, dialogs, tray | `Menu`, `dialog`, `Tray` | `tauri::menu`, the dialog plugin, `tauri::tray` | `app.menu`, `window.choose`, `app.tray`: [desktop.md](desktop.md), [system.md](system.md) |
| One running app | `requestSingleInstanceLock` | the single-instance plugin | always, with `app.on_opened`: [system.md](system.md#one-app-links-and-files) |
| Settings | a package | the store plugin | `system.save` and `load`, or `extensions/store` |
| Secrets | `safeStorage` | a plugin | `system.keep` and `secret` |
| Files of the app's own scheme | `protocol.handle` | `register_uri_scheme_protocol` | `app.provide` |
| Development | a tool such as Electron Forge | `tauri dev` | `alloy dev` |
| Packages | a tool such as electron-builder | `tauri build` | `alloy package`: deb and rpm, app and dmg, and an installer for Windows: [shipping.md](shipping.md) |
| Updates | `autoUpdater`, on Linux through the package manager | the updater plugin | `app.updates`: [shipping.md](shipping.md#updates) |
| Tests in the real app | Playwright, WebdriverIO | tauri-driver | `alloy test` |
| Global shortcuts | `globalShortcut` | a plugin | `app.shortcut`, where the desktop has the portal for it |
| Dragging files out | `webContents.startDrag` | a package | `window.drag` |
| Printing, spell checking, downloads | yes | partly | **only what the system's engine does by itself** |
| AppImage, Flatpak, Snap | yes | yes | **missing** |

The sources for what is said about the others are in [research.md](research.md); their names of functions were written down in December 2026.

## Moving an app

**From Electron, with the code for Node in TypeScript: [from-electron.md](from-electron.md).** With a core in Eider, or from Tauri:

1. Take the page as it is. `alloy new` with its framework shows where the files go; a page that needs a server has to be exported first: [web.md](web.md).
2. Replace `ipcRenderer.invoke('x', a, b)` by `alloy.invoke('x', { a, b })`: a command takes one value.
3. Write each handler again in Eider. This is the work, and nothing does it for you.
4. The page may load nothing from other sites until the app allows it: `app.allow("connect-src", "https://api.example.com")`.
5. Storage of the page, such as localStorage, starts empty.
