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
  it: `title`, `size`, `maximize`, `fullscreen`, `minimize`, `show`, `hide`, `focus`, `close`, `state`.
- Any window but "main" can call **nothing without a grant**: [security.md](security.md#what-each-window-may-use).
- The fields of its options: `name, title, path, width, height, min_width, min_height, resizable, frame, maximized, fullscreen, hidden,
  parent, modal` (`Options` in [engine.ei](../engine.ei)).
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

## What the system decides

- Wayland places windows itself, so there is no position in the API.
- GNOME maximizes no window that has a parent, when the app runs on GTK 4.
- GTK 4 has no "always on top", so Alloy has none on Linux.
