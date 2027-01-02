# Changelog

## 0.14.4 (2027-01-02)

- What was slow in a slow call: `call.step("query", || db.query(..))` in a handler, `step('query', () => db.query(..))` in TypeScript. The panel of calls, `alloy page calls` and `ALLOY_TRACE=1` show how long each step took and how often it was done ([tools.md](docs/tools.md#while-you-develop), #45).
- A function that calls itself until the stack is full gives a crash report with its name, its line and what to do. Before, WebKit's own handler was in the way, and the report said only that the app did not close in order (#37).
- Tests: a handler that keeps a processor busy for ten seconds holds up no frame of the window (#45), and each of the seven mistakes that `alloy crash` knows in a handler is made and recognised (#37).
- Tested with Eider 0.14.3.

## 0.14.3 (2027-01-02)

- From nothing to an open window in three commands, tried on a fresh Fedora 44 and Ubuntu 24.04 (#23). `install.sh` offers to install what is missing, after one question: Eider, with its own installer and in the version that this Alloy needs, clang, and the system's web engine. `| sh -s -- --deps` does not ask, for scripts and agents.
- `alloy doctor --install` runs the commands that `alloy doctor` shows. Of the two WebKitGTKs it asks for one only, on a machine without a desktop for Xvfb too, and on a Mac for what a Mac needs: it used to ask for WebKitGTK there.
- The installed `alloy` finds Eider in `~/.eider` also when that is not in your PATH. On Windows it uses the clang that Eider 0.14.2 brings along, so LLVM-MinGW need not be installed by itself.
- The pages that said that Alloy is mostly for Linux say what is so now: [compare.md](docs/compare.md), [reference.md](docs/reference.md).

## 0.14.2 (2027-01-02)

- Can everyone use the app? `await app.accessible()` in a test, and `alloy page accessible` for the app that `alloy dev` runs, find what keeps people out who use a screen reader or only the keyboard, or see less well: controls without a name, things to click that the Tab key does not reach, text that is too pale, and pictures that nothing describes. Each comes with its place and a way to fix it ([tools.md](docs/tools.md#can-everyone-use-it), #47). It needs no package, and is in no program that you ship.
- The test of a new app has that check, and `AGENTS.md` tells coding agents about it.

## 0.14.1 (2027-01-01)

- Backends in TypeScript run on Windows too, on x64 (#43), with the same code: commands, streams, events, windows, menus, dialogs, notices, the tray, and files that are dropped or opened. An installer brings bao and its licences.
- Files that the user has picked can be read and written in parts on Windows: `file.reader()` and `file.writer()`, and `scope.File.reader` and `writer` in Eider.
- `alloy test` begins when the page has loaded and its first timers have run. It began a moment before, and could click what did not listen yet, as with jQuery's `$(..)`.

## 0.14.0 (2027-01-01)

- Alloy needs Eider 0.14, in which everything is public unless it says `private` or `internal`, and `pub` is gone. Your own `main.ei` needs no change; modules beside it do: see "From 0.13 to 0.14" in Eider's upgrade notes. In `eider.toml`: `eider = "0.14"`, and `alloy` at 0.14.0.
- What of Alloy is not for apps is `private` now, as it was without `pub`.

## 0.13.2 (2027-01-01)

- [From Electron](docs/from-electron.md): how to move an app, what becomes what, and a real one as an example, [encrypt0r](examples/encrypt0r) (#43).
- Files that the user has picked, dropped or opened can be read and written as streams of Node, of any size: `file.reader()` and `file.writer()`, and `file.size()`. A write that fails leaves the old file. In Eider: `scope.File.reader` and `writer`.
- The build writes the types for the page, `src/alloy`, also in an app that was not made with `alloy new`.
- A backend in TypeScript runs on bao 0.0.18.

## 0.13.1 (2027-01-01)

- Notices, the tray, the clipboard and links from TypeScript (#43): `notify`, `tray`, `clipboard` and `openLink` in `backend/alloy.ts`. Each button and each entry has its function beside it (docs/typescript.md).
- Files and folders that the user drops on a window (`windows.onDrop`) or opens with the app (`onOpen`) come to the backend as files it may use, without a grant in `alloy.toml`.
- With `links` or `files` in `alloy.toml`, an app with a backend in TypeScript runs once: a second start goes to the first.
- In tests, `app.drop` and `app.open` stand for the user, `app.links()` has the addresses that the app opened, and `app.menu` also chooses from the tray. No browser opens in a test any more.
- `alloy test` no longer hands the test to an app of the same id that is running.

## 0.13.0 (2027-01-01)

- Needs Eider 0.13. In your app set `eider = "0.13"`, and Alloy, `json` and `sqlite` to 0.13.0. Alloy's own functions are as they were.
- What changes is in Eider: when a task of a `task.Group` fails or is cancelled, the waits of the others end at once. What must still be done then goes into `task.cleanup` ([its notes](https://eider-lang.github.io/docs/tooling/compatibility.html)).
- `alloy dev` waits up to a second for the text of a file that was just emptied. Before, a slow save could build the app twice, or show an error that was gone at once.

## 0.12.5 (2027-01-01)

- Windows, menus and dialogs from TypeScript (#43): `windows.open`, `windows.onClosing`, `menu.set`, `popup` and `dialog` in `backend/alloy.ts` (docs/typescript.md). A menu entry has its function beside it, and a window its grants.
- Files and folders that the user chooses in a dialog can be read and written by the backend without a grant in `alloy.toml`: the app does it, and nothing beside them is open.
- `app.menu('Save')` in a test chooses an entry of a menu.
- A menu entry that the app has enabled or checked is so in the windows that open later too.

- `alloy dev` builds when the content of a file has changed, and not when it was only saved again or touched.
- A backend in TypeScript runs on bao 0.0.16. `backend_allow` can name a directory that is not there yet, and bao itself names the lines of the source in errors.

## 0.12.4 (2027-01-01)

- Streams, events and binary data in TypeScript (#43): `streams`, `events` and `binary` beside `commands` in `backend/main.ts`. A stream is a generator, which waits while the page is slow and ends when the page leaves the loop. `const saved = event<Note>()` makes an event, and `saved.emit(note)` tells the windows. The page gets the types of all of them from the source (docs/typescript.md).
- Checked with Eider 0.12.9.

## 0.12.3 (2027-01-01)

- Commands in TypeScript (#43): `alloy new react notes --typescript`, or `backend = "backend/main.ts"` in `alloy.toml`. The page calls them like those in Eider, and gets their types from their source. They run in a process of their own, by [bao](https://github.com/eider-lang/eider-bao) with most of Node's modules, which the build fetches and the packages contain. On Linux and macOS, not on Windows yet (docs/typescript.md).
- That process reaches the app's own directories and nothing else. `backend_allow` in `alloy.toml` adds hosts, paths and programs, and `alloy caps` lists them.
- If the backend crashes, it starts again. `alloy crash` names the line in the TypeScript source and says how to fix what it knows, such as a missing grant. `alloy dev` starts only the backend again when its code changes.
- The types that a new app begins with are valid TypeScript; the file had a line in it that npm had printed.
- A program on Linux always keeps the C mathematics library, whatever the linker's default is. Apps had it before too, but only because a function of Alloy needs it. With Eider 0.12.8 programs without Alloy keep it as well.

## 0.12.2 (2027-01-01)

- More than one program in an app: `programs = "../cli/target/tool"` in `alloy.toml` names programs that are already built, such as a command line tool or a helper. `alloy build` and `alloy dev` put them beside the app, the packages of all three systems have them, and `app.system().beside("tool")` finds them (docs/tools.md). An update replaces them together with the app, and goes back for all of them if it fails (#55).
- `program = "notes"` names the program, its packages and its updates; before, that was always the name of the app's directory. A name that no package can have is an error that says which letters can be in it. `replaces` lets a package take the place of the one with the old name (#56).
- `linux_icon` is an icon for Linux alone, such as an SVG where macOS and Windows need a PNG. A PNG of a size that menus on Linux do not look for, such as 1024 pixels, is now put where they find it (#56).
- An update on Linux and Windows that cannot be put in place leaves no note behind, so the app offers it again.
- docs/tools.md lists all keys of `alloy.toml`.

## 0.12.1 (2026-12-31)

- An app whose Eider code uses TLS builds, as with `pool.system()` of eider-http for an `https` address. Before, `alloy build` ended with undefined `ec_crypto_` functions. It links what the compiler says the app needs, so the same goes for C libraries that a package names under `[ffi] libs` (#54).
- That needs Eider 0.12.6 (`eider upgrade`); other apps build with any 0.12.
- `scripts/release.sh` publishes only what passed on macOS too.

## 0.12.0 (2026-12-31)

- Needs Eider 0.12. In your app set `eider = "0.12"`, Alloy and `sqlite` to 0.12.0, and `json` to 0.12.1, which is faster. Alloy's own functions are as they were, and fail with a `String` as before.
- What changes is Eider's own library: its functions for files, the network and programs now fail with `ioerror.Error`. Where a `String` is needed, as in a command that returns `Result[T, String]`, `fs.read(path)?` becomes `match`, or `fs.read(path).map_err(|e| -> String { e.message })?`. The compiler names each place.
- `alloy dev` builds once when a file is saved. It could look while the file was half written, and then built it twice or said that it was wrong; the second start also took the answer from an `alloy page` that ran just then.
- `alloy test` on Linux without a display: it removes the display number of the test before, and says so when a display ends before its test.
- Tested on macOS 15 and 27. In the tests on 27, a file dragged out of a page sometimes found no window to drop on, and did when dragged again (#53).

## 0.11.10 (2026-12-30)

- Windows that stay above those of all apps (`o.above`, `Window.above`), and windows that show the desktop where the page paints nothing, clear or blurred (`o.backdrop`). `windows.offers()` says what the desktop has: GTK 4 has nothing above all others, and only macOS and Windows 11 blur (docs/windows.md).
- A number and progress on the app's icon in the dock or the taskbar: `windows.badge(3)`, `windows.progress(Some(40))`. On macOS a packaged app asks the user for notices at the first number, because the Dock shows none without.
- `Window.drag` lets the user drag files out of the page into other programs (docs/desktop.md).
- On macOS the parent of a `modal` window takes no clicks while that is open. Before, `modal` did nothing there.
- On Windows a window without a frame (`o.frame = false`) shows its page. It was blank before.
- On Windows `app.on_files` gets the files that the user drops from the Explorer. The page refused them before.
- Tested on macOS 27. Made and tested with Eider 0.11.5. `alloy doctor` and the docs install Eider with mise.

## 0.11.9 (2026-12-30)

- `Window.pick` gives the files that the user chooses as `scope.File`, which can be read and written, and nothing beside them; `Window.pick_folder` gives a folder the same way. `scope.choices` lets the page come back to a chosen file by an id, without paths (docs/security.md).
- Such a file keeps its rights when it is written, and is not written when they forbid it. `Scope.write` makes files for the user alone, as before.
- `alloy test` can take pictures, read the page's console, the clipboard and the app's notices, click a notice, and set the time of the page (docs/tools.md). A test that fails says what the console had, and leaves a picture of the window.
- In `alloy test` the app has a clipboard of its own, and its notices do not appear on the desktop.
- Linux without a display: several `alloy test` or `alloy dev` at the same time no longer take each other's.
- On macOS, Alloy is for Apple silicon only. Intel Macs are no longer supported.

## 0.11.8 (2026-12-30)

- The helpers for React, Vue, Solid, Svelte, Preact and Lit take the name of a command, `useCommand('greet')`, and know its types from your Eider code: the editor completes the name, and a wrong argument stops the build.
- The same for streams and events: `useStream`, `useLatest` and `useEvent`, with the names that each framework is used to (docs/web.md). They end with the component. An app made earlier gets them by copying its file and `command.ts` from `js/helpers`.
- `alloy test` runs on macOS, with the same test files as on Linux and Windows. It asked for Xvfb there.
- macOS on Intel: `Scope.list` gave wrong names, so that an app that looks for a file by listing its directory did not find it. The example `notes` lost its notes by that: update apps that use `list` on Intel Macs.
- The example `notes` keeps what is typed while it starts.

## 0.11.7 (2026-12-30)

- `alloy crash` knows crashes in native code: which C function crashed, the line of your source that called it, and what to do when the cause is known. Before, such a report said only that the app had not closed in order. `alloy dev` prints it at once (docs/tools.md).
- `alloy package` and `alloy release` keep the lines of each build in `target/symbols/`, so that a report from a user of the packaged app can be read. Keep that directory. `alloy build` takes about a tenth longer for it; `alloy dev` does not.
- `alloy dev`: Ctrl+Shift+L shows every call of the page with its argument, answer, time and error, also those that still run. `alloy page calls` prints the same for scripts and agents.
- `on_report` gets the new kind `native`. `app` now means that nothing says why the app ended.

## 0.11.6 (2026-12-29)

- `alloy page` right after `alloy dev` waits until the app has been built and its page has loaded. In 0.11.5 it could wait 45 seconds for nothing.

## 0.11.5 (2026-12-29)

For coding agents, and for people who want to know what went wrong.

- `alloy crash`: the last thing that went wrong in an app, with the lines of your source, where it came from, and how to fix it when Alloy knows the cause. `--log=` reads the reports of a user. `alloy dev` prints the same when it happens (docs/tools.md). A crash in native code still has no place.
- `alloy page`: looks at the app that `alloy dev` runs and uses it, from the terminal: its text and controls, clicks, typing, its console, a picture, its commands, any JavaScript. Only a development build answers.
- `alloy dev` works without a display, with Xvfb, as `alloy test` does.
- `alloy new` writes an `AGENTS.md`, which tells coding agents how to work on the app.
- `--json` for `test`, `page` and `crash`; code that does not build has the file, line, message and fix of each error, from every command.
- A test that fails says at which line, and what the page has instead of what it looked for.
- macOS: code that does not build ended the app under `alloy dev`. It shows the error over the page now, and closes in order when it is built again.
- macOS: an installed `alloy` did not find its templates, so `alloy new` and `alloy test` failed.
- For those who write an engine: `engine.Engine` has `picture`, and `engine.Event` has `Pictured`.

## 0.11.4 (2026-12-29)

- Windows: after an update by `app.updates` the settings show the app's new version. They kept the one that was installed.
- Windows: that the installer gets WebView2 where it is missing is tested now.

## 0.11.3 (2026-12-29)

New addresses.

- Alloy is at github.com/eider-lang/eider-alloy, and takes eider-json from github.com/eider-lang. A package is known by its address, so an app that takes this version changes all its `github.com/klxdev/eider-*.git` to `github.com/eider-lang/eider-*.git` together, and the versions of Eider's other libraries to 0.11.1 or later. An app that stays on 0.11.2 still builds.
- On macOS build with Eider 0.11.3, and build apps again that an earlier 0.11 has built: those of 0.11.0 and 0.11.1 can end without a word, rarely, and with 0.11.3 short waits end in time (docs/macos.md).

## 0.11.2 (2026-12-28)

Windows apps that can be installed.

- `alloy package exe`: an installer for Windows, for one user and without an administrator, with the start menu, links, files, WebView2 where it is missing, and a way to remove it all (docs/shipping.md).
- `ALLOY_SIGN` on Windows: the command that signs the program, the installer and what `alloy release` writes.
- Alloy's tests run on Windows too with each change.

## 0.11.1 (2026-12-28)

A first version for Windows, and on macOS what only Linux had. There is no 0.11.0.

- Needs Eider 0.11, the first with downloads for macOS and Windows.
- Windows, a first version, with WebView2: windows, commands, files, menus, dialogs, the tray, updates and the tools (docs/on-windows.md).
- macOS: updates, which replace the whole app, signed as it is; `system()` with the theme, language, battery, keeping awake, starting with the login, secrets and `reveal`; `on_system`; and `app.shortcut` (docs/macos.md).
- macOS: windows follow the theme also after it changes. They kept the one of their start.

## 0.10.9 (2026-12-28)

Mac apps that can be installed, and open links and files.

- `alloy package app` and `alloy package dmg`: Mac apps, signed with the certificate that `ALLOY_SIGN` names (docs/shipping.md).
- On macOS links and files open the app, a second start goes to the first, and `app.tray` is an icon in the menu bar (docs/macos.md). Notices are written, but not tested.
- macOS: a window that is hidden on its way from the Dock stays hidden.

## 0.10.8 (2026-12-27)

A first version for macOS.

- `alloy test` says why when the app or its display does not start. It failed without a word.
- macOS, a first version: windows, commands, files, menus, dialogs and the clipboard work on Apple Silicon and Intel (docs/macos.md).
- Tested with Eider 0.10.11.

## 0.10.7 (2026-12-26)

Loose ends on Linux.

- `app.shortcut`: keys that work while another app is in front, where the desktop has a portal for them; `system().has_shortcuts()` says why not.
- `app.forget_storage()`: the pages' storage is gone when the app ends.
- `system().theme().still`: the user wants little motion.
- Tests that two apps do not see each other's storage, and that settings are whole after a kill.
- Releases come with their sources as one file, a checksum and GitHub's attestation of where it was made.

## 0.10.6 (2026-12-26)

Tests, tracing, extensions and a guide.

- `alloy test` runs an app's own tests in its real window, and answers its dialogs. New apps have a first one. Other builds have no way to run them.
- `ALLOY_TRACE=1` prints each call, how long it waited and ran, and says when the window's own thread was busy.
- Extensions are ordinary packages (docs/extensions.md); `extensions/store` keeps texts for the page.
- docs/guide.md, with the app it builds in `examples/notes`, and docs/compare.md for those who come from Tauri or Electron.
- `scope.of_file`, for a file that the user has chosen, and `create` for a scope's directory.

## 0.10.5 (2026-12-26)

Shipping an app, on Linux (docs/shipping.md).

- `alloy package deb` and `alloy package rpm`, with the menu entry, the icon, and the links and files that open the app. CI installs, starts and removes both on
  fresh Ubuntu, Debian and Fedora.
- Updates from any web server: `app.updates`, `alloy key` and `alloy release`. Signed, as patches where that is smaller, to a share of the users first if you like, and
  undone when the new version does not come up in three starts.
- Reports of crashes and errors, in a file on the user's machine: `app.on_report`.

## 0.10.4 (2026-12-26)

Security (docs/security.md): who might attack an app, and what stops them.

- **Changed:** a window other than "main" can call nothing until the app grants it: `app.grant("settings", List["save"])`. The same for events. Calls without a grant
  reject with the kind `denied`.
- `alloy.scope`: files below one directory by names from a page. `..`, whole paths and links that lead out are refused by the kernel.
- `alloy build` fails when a package can reach more than `alloy.caps` says.
- `app.provide`: addresses of the app's own, from memory or from files of any size.
- Pages can ask for parts of a file (`Range`), as video and audio do.

## 0.10.3 (2026-12-26)

The `alloy` command (docs/tools.md), written in Eider, in place of the scripts.

- `install.sh`; `alloy new`, `dev`, `build`, `run`, `types`, `caps`, `doctor` and `schema`, with `--json` for other programs.
- Apps live anywhere and get Alloy as a git dependency. A program is written to the app's own `target/`.
- `alloy dev` builds and starts the app again when its Eider code changes, and shows errors over the page. Development builds have WebKit's inspector.
- `alloy.toml` for the app's id and name. `app.system().version`.
- `alloy caps --check` fails when a package has come to reach more than was accepted.
- `scripts/app.sh`, `new.sh` and `dev.sh` are gone.

## 0.10.2 (2026-12-26)

The system the app runs on, on Linux (docs/system.md).

- `app.id`, the app's name for the system. Pages' storage is kept under it: an app that sets one starts with an empty localStorage.
- One running app, and links and files that open it: `app.on_opened`. `alloy.restart()`; SIGTERM and SIGINT end the app in order.
- `app.system()`: notices, the theme, language, battery, keeping awake, opening files and addresses, start at login.
- Settings as an Eider record, the app's directories, and secrets in the desktop's keyring.
- A tray icon with a menu: `app.tray`. Sleep, lock and theme changes: `app.on_system`. Screens: `windows.displays()`.
- Windows that open as large as they were: `remember` in their options.
- Pages follow the desktop's dark or light.
- A page whose process crashes is loaded again, the second time without the graphics card. Known faults with NVIDIA's driver are worked around.

## 0.10.1 (2026-12-26)

The desktop around the page, on Linux (docs/desktop.md).

- Menu bars, shortcuts and menus at the pointer: `app.menu`, `app.on_menu`, `app.menus`, `window.popup`.
- Dialogs to open and save files, choose a folder, and ask a question: `window.choose`, `window.message`.
- The clipboard: text, HTML, images, or anything with a media type: `app.clipboard`.
- Files dropped on a window come with their paths: `app.on_files`.

## 0.10.0 (2026-12-26)

The first release, for Linux: typed commands, windows, and pages from any web framework.

- A prototype for Linux: one window, commands that the page calls with `alloy.invoke`, handlers off
  the UI thread, and an example that is a single file.
- The app's web directory at `alloy://app/`, with content types and routes of the browser; `alloy.app` takes the directory
  instead of one page. Tested with seven frameworks and plain HTML (`scripts/web.sh`, docs/web.md).
- Every file is sent with a Content-Security-Policy that lets a page run only the app's own scripts and reach only the app's own files.
  `app.allow(directive, source)` allows more.
- Static exports of Next, Nuxt, SvelteKit, SolidStart and Astro, tested like the other frameworks (`scripts/web.sh sites`).
- Templates for plain HTML, React, Vue, Solid 2, Svelte, Preact and Lit (`scripts/new.sh`), and a helper for each framework that keeps
  a command's data, error and pending state (`js/helpers`).
- `scripts/dev.sh` runs an app with its dev server. `scripts/app.sh` runs `npm run build` when the app has a package.json.
- Development builds (`scripts/app.sh --dev`) that show a dev server, with hot reload.
- Typed commands: a handler takes and returns Eider values. The build writes their types as TypeScript (`src/alloy/commands.d.ts`, or
  `scripts/app.sh --types`). An error is a value too, and `AlloyError.kind` says what went wrong.
- `app.stream`, `app.event`, `app.binary` and `app.command_with`; `alloy.stream`, `alloy.on`, `alloy.binary` and `signal` in the page.
- Several windows: `app.windows()`, `app.window` for the first, `app.on_closing`, `app.stay_open`, windows without a frame
  (`data-alloy-drag`), and `alloy.window` in the page. A window is shown when its page is built.
- Messages carry a secret, so that a frame cannot call commands. At the end, handlers have two seconds and no longer hold up the app.
- Rendering engines behind one interface (`engine.ei`). A Linux app runs on WebKitGTK 6.0 (GTK 4) or 4.1 (GTK 3) and
  takes the first that is installed.
- No C code: the window, the engines and the program's `main` are Eider. Building an app no longer needs GTK's development packages.
