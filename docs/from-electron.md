# From Electron

An Electron app keeps its page and most of its code for Node. What is written anew is what calls `electron`: the main process, the preload script and the IPC. This works on **Linux and on macOS with Apple
silicon**; on Windows a backend in TypeScript does not run yet.

[examples/encrypt0r](../examples/encrypt0r) is a real one: [encrypt0r](https://github.com/kunalnagar/encrypt0r), which encrypts files with a passphrase. Its page, its styles and its code for encryption are
nearly as they were. `main.ts` and the adapter for the IPC are new, and a file is one that the user has dropped or chosen instead of a path.

## Step by step

1. `alloy new react app --typescript`, or with `html`, `vue`, `solid`, `svelte`, `preact` or `lit`. Put your page in the place of the one in `src`, and its packages into `package.json`. A page that is built with Vite needs nothing else;
   for others, `build`, `dev` and `dev_url` in `alloy.toml` say how it is built ([tools.md](tools.md)).
2. Put the code of your main process that does not use `electron` into `backend`. It runs on [bao](https://github.com/eider-lang/eider-bao), which has most of Node's modules.
3. Each `ipcMain.handle` becomes a command of `backend/main.ts`, and each `webContents.send` an event. `alloy build` then says with TypeScript where the page calls something that is not there.
4. Delete the preload script. The page has no Node and never had `electron`: it has `alloy`, and only the commands that you wrote.
5. Look for paths. A file that the user picks is a `PickedFile`, not a path: [below](#files).
6. Run `alloy build`, and then each feature once: what the backend may not reach fails, and `alloy crash` names the line of `alloy.toml` that would allow it.

## What becomes what

| Electron | Alloy, from `./alloy` in the backend |
|---|---|
| `ipcMain.handle('save', (e, a, b) => ..)`, `ipcMain.on` | `commands: { save({ a, b }, { window }) { .. } }`: one argument |
| `ipcRenderer.invoke('save', a, b)`, `send` | `alloy.invoke('save', { a, b })` in the page |
| `webContents.send('saved', note)` | `const saved = event<Note>()`, `events: { saved }`, `saved.emit(note)` |
| `ipcRenderer.on('saved', (e, note) => ..)` | `alloy.on('saved', (note) => ..)` in the page. It returns what ends it |
| `contextBridge`, `preload` | nothing: the page can call the commands and no more |
| `new BrowserWindow({ .. })` | the first one is in `main.ei`, the others `windows.open({ name, title, path, grant })` |
| `win.on('close', (e) => e.preventDefault())` | `windows.onClosing((window) => false)` |
| `Menu.setApplicationMenu`, `menu.popup` | `menu.set([..])`, `windows.get(name).popup([..])`. `role: 'copy'` is `'copy'` |
| `dialog.showOpenDialog`, `showSaveDialog`, `showMessageBox` | `dialog.open`, `save`, `folder`, `message` |
| `Tray`, `Notification`, `clipboard` | `tray.set`, `notify`, `clipboard` |
| `shell.openExternal(url)` | `openLink(url)`: https, http and mailto |
| `app.getPath('userData')` | `dirs.data`, `dirs.config`, `dirs.cache`, `dirs.state` |
| `app.requestSingleInstanceLock`, `open-file`, `open-url`, `process.argv` | `links` and `files` in `alloy.toml`, and `onOpen(({ files, links }) => ..)` |
| `app.setBadgeCount`, `win.setProgressBar`, `screen` | `windows.badge`, `windows.progress`, `windows.displays` |
| `app.quit()` | `quit()` |
| `electron-store` | a JSON file in `dirs.config` |
| `child_process`, `fetch`, other files | as before, with a line in `backend_allow` |
| `electron-builder`, Electron Forge | `alloy package`: [shipping.md](shipping.md) |
| Playwright, Spectron | `alloy test`: [tools.md](tools.md#tests) |

These are in `main.ei`, in Eider: `globalShortcut` (`app.shortcut`), `safeStorage` (`system.keep`), `autoUpdater` (`app.updates`), `protocol.handle` (`app.provide`), `powerMonitor` and `nativeTheme` (`app.on_system`).
There is nothing for `<webview>`, `BrowserView`, `desktopCapturer`, `webRequest` and the extensions of Chrome.

## Files

In Electron a path is enough to read a file. Here the backend reads only the app's own directories, and what the user has picked in a dialog, dropped or opened:

```ts
windows.onDrop(async ({ files }) => { source = files[0] })
const to = await dialog.save({ title: 'Save', name: `${source.name}.enc` })

await pipeline(source.reader(), createGzip(), to.writer())   // in the place of createReadStream(path) and createWriteStream(path)
```

`reader` and `writer` are streams of Node, for files of any size. A file that is written has its old content until the stream has finished, so one that fails leaves no half file. For small files there are `text()`, `bytes()` and `write()`.
The page sees no drop once `windows.onDrop` is called; tell it with an event what was dropped.

To work on many files that nobody picks, such as a music folder, allow them: `backend_allow = "read:~/Music"`. `node:fs` then reads them as before.

## What to look out for

- **The order of two reads.** Code may rely, without knowing it, on one file being read before another. encrypt0r did: it listened to a stream before the `pipeline` was there, and lost its beginning.
  Attach a listener for `data` after the pipeline.
- **The engine is that of the system**, WebKit, and not Chromium. Try your page in Safari or GNOME Web if it uses what is new in Chrome.
- **Packages with native code** (`.node` files) do not work in the backend yet.
- **The storage of the page**, such as localStorage, starts empty. What the old app kept in `userData` is in another directory, which the backend can read with a `read:` in `backend_allow`.
- The page loads nothing from other sites until `main.ei` says so: `app.allow("connect-src", "https://api.example.com")`. Or let the backend fetch it.
