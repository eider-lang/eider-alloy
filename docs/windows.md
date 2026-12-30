# Windows

```eider
let mut app = alloy.app("Notes", WEB)
app.window.width = 1200 // the first window, called "main"
app.window.min_width = 400

let windows = app.windows() // for handlers, which run on other threads
app.command("settings", |_: types.Empty| -> Result[types.Empty, String] {
    let mut o = alloy.window("settings", "Settings")
    o.path = String.from("/settings")
    o.parent = String.from("main")
    let w = windows.open(o)
    Ok(types.Nothing)
})
app.grant("settings", List["save_settings"]) // what its page may call
```

- A window has a **name**. Opening one whose name is open brings that one to the front. `windows.named("settings")` is a handle to
  it: `title`, `size`, `maximize`, `fullscreen`, `minimize`, `above`, `show`, `hide`, `focus`, `close`, `state`.
- Any window but "main" can call **nothing without a grant**: [security.md](security.md#what-each-window-may-use).
- The fields of its options: `name, title, path, width, height, min_width, min_height, resizable, frame, maximized, fullscreen, hidden,
  parent, modal, above, backdrop` (`Options` in [engine.ei](../engine.ei)).
- It is **shown when its page is built**, so nobody sees an empty one; after two seconds in any case.
- A handler of `command_with` knows who calls: `call.window`. An event goes to all windows, `event.emit_to(window, value)` to one.
- The app ends with its last window. `app.stay_open()` keeps it, until `alloy.quit()`.

## Unsaved work

```eider
app.on_closing(|w: alloy.Window| -> bool { saved.load(atomic.SeqCst) == 1 })
```

It is asked when the user closes a window, or the page calls `alloy.window.close()`; `false` keeps the window. It may take its time.
`w.close()` in Eider closes without asking.

## A title bar of your own

With `o.frame = false` the page draws it:

```html
<header data-alloy-drag>Notes <button onclick="alloy.window.close()">×</button></header>
```

What has `data-alloy-drag` moves the window, and two clicks on it maximize it; buttons, links and fields in it work as usual. The edges
of the window resize it. The page also has `alloy.window.minimize()` and `alloy.window.maximize()`, for its own window only.

## Above all others, and what is behind the page

```eider
import alloy.engine

let can = windows.offers()          // { above, clear, blurred, badge }: what this desktop has
o.above = can.above                 // stays above the windows of all apps; w.above(false) later
o.backdrop = engine.Blurred         // or engine.Clear
```

With `Clear` the desktop is seen wherever the page paints nothing, and with `Blurred` it is blurred, as macOS and Windows 11 have it. The page must
have no background of its own there. A desktop that has not what `backdrop` asks for gives the usual window, so tell the page what `offers` says
if its colors depend on it.

| | above | Clear | Blurred |
|---|---|---|---|
| Linux, GTK 4 | no | with a compositor, as GNOME and KDE have | no |
| Linux, GTK 3 | on X11, not on Wayland | the same | no |
| macOS | yes | yes | yes |
| Windows | yes | yes | from Windows 11 22H2 on |

## The app's icon

```eider
windows.badge(3)            // a number on it, in the dock or the taskbar; 0 takes it away
windows.progress(Some(40))  // of 100; None when it is over
```

On Linux the docks of KDE and Ubuntu and Dash to Dock show it, for an app that is installed with its `.desktop` file. GNOME without an
extension does not; `windows.offers().badge` says so. On macOS a packaged app has a number only when the user allows its notices: macOS asks at the first one. Windows shows a number above 99 as 99+.

## What the system decides

- Wayland places windows itself, so there is no position in the API.
- GNOME maximizes no window that has a parent, when the app runs on GTK 4.
