# The desktop around an app: notices, the tray, links, settings, secrets

On Linux these are services of the desktop, over D-Bus. What a desktop does not have is an `Err` that says so. On macOS
some are not there yet and are an `Err` too (docs/macos.md). On Windows they are Win32's (docs/on-windows.md).

```eider
let mut app = alloy.app("Notes", WEB)
app.id = String.from("org.example.notes") // or `id` in alloy.toml: its name for the system, which must never change
let s = app.system()                      // for the handlers to use; most calls wait, so make them there
```

The pages' own storage (localStorage, IndexedDB) is kept under the `id` too, so no other app sees it. Without one it is the program's name.

## One app, links and files

```eider
app.on_opened(|what: List[String]| -> () { .. }) // ["/home/ada/a.txt", "notes://open/7"]
```

With it the app runs once. A second start hands what it was given to the first, whose window comes to the front, and ends. Files come with
their whole path. **Links come from outside: anybody can make one.** Take them apart and check them, and never use one as an address or a command.

An installed package says which links and files the app opens. For an app without one, `s.open_links("notes")` does it for the user.

`alloy.restart()` ends the app and starts it again. SIGTERM and SIGINT end it like its last window. `s.autostart(true)` starts it when the user logs in.

## Notices

```eider
let mut n = system.notice("Saved", "3 notes")            // import alloy.system
n.actions.push((String.from("undo"), String.from("Undo")))
let number = s.notify(n)?                        // withdraw(number) takes it back
app.on_notice(|number: i64, action: String| -> () { .. }) // "undo", or "default" for a click on the notice
```

## The tray

```eider
let icon = app.tray("mail-unread", List[menu.item("new", "New note", ""), menu.quit()]) // icon.set(..) later
```

What is chosen goes to `app.on_menu`; a click on the icon is `"tray"`. **GNOME shows no tray without an extension.** Ask `s.has_tray()`
before you hide the only window. An app that lives there needs `app.stay_open()`.

## Settings, directories and secrets

```eider
@[derive(Serialize, Deserialize)]
type Settings = { name: String, @[serialization(default)] wrap: bool } // new fields need the default

let old: Option[Settings] = s.load()?
s.save(Settings(String.from("Ada"), true))?
```

`s.beside("tool")` is the path of a program that comes with the app ([tools.md](tools.md#more-than-one-program)).

The file is the old one or the new one, never a part. `s.dirs()` has the app's `data`, `config`, `cache` and `state` directories (XDG).

`s.keep("token", bytes)`, `secret("token")` and `forget("token")` use the desktop's keyring (GNOME Keyring, KWallet). It may ask the user for a
password. Without a keyring they fail: Alloy never writes a secret into a file.

Pages have their own storage, such as localStorage. Each app's is its own, found by its id. `app.forget_storage()` keeps it in memory only, so that it is gone when the app ends.

`o.remember = true` on a window's options opens it as large as it was last time. Not in the same place: GTK 4 and Wayland give an app no say in that.

## The rest

| | |
|---|---|
| `s.theme()` | dark or light, the accent colour, high contrast. Pages follow it with `prefers-color-scheme` |
| `app.on_system(..)` | `Dark(on)`, `Sleep`, `Wake`, `Lock`, `Unlock` |
| `windows.displays()` | place, size and scale of each screen |
| `s.language()` | `"de-CH"` |
| `s.battery()` | per cent, and whether it charges |
| `s.stay_awake("a film")` | keeps the screen on, until `rest(number)` or the end of the app |
| `s.open(address)` | in the user's browser or mail program: `https:`, `http:` and `mailto:` only |
| `s.open_file(path)`, `reveal(path)` | in its usual program; in the file manager |
| `s.open_with(address)` | any address. It can start programs, so never one that a page or a stranger gave |

`s.theme()` also says whether the user wants little motion (`still`); pages have `prefers-reduced-motion` for it.

## Keys while another app is in front

```eider
app.shortcut("note", "A new note", "CTRL+ALT+n", || -> () { windows.named(String.from("main")).show() })
```

The desktop asks the user, who may choose other keys or none. This goes through the desktop's portal (GlobalShortcuts), which not every desktop has: `s.has_shortcuts()` is an
error that says so. It is tested against a stand-in for the portal, not yet on a real desktop.

## When the page crashes or stays empty

If the process that shows the page dies, Alloy loads the page again; if it dies again within 30 seconds, without the graphics card. The
app's Eider side does not notice. After three times it stops, and says so on the standard error.

With NVIDIA's driver, WebKitGTK is known to show an empty window under X11 and to be thrown out under Wayland
([WebKit](https://bugs.webkit.org/show_bug.cgi?id=280210), [Tauri](https://v2.tauri.app/develop/debug/linux-graphics/)). When that driver is loaded, Alloy sets
`WEBKIT_DISABLE_DMABUF_RENDERER=1` or `__NV_DISABLE_EXPLICIT_SYNC=1`, unless the variable is set already. This follows those reports; it has not been
tried on such a machine. `ALLOY_SAFE_GRAPHICS=1` turns the graphics card off from the start.
