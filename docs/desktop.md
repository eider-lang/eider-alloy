# Menus, dialogs, the clipboard and files

What these do is the system's own: GTK's menus and dialogs on Linux. Handlers run in tasks, so waiting for the user holds up nothing.

## Menus

```eider
import alloy.menu

app.menu(List[
    menu.sub("File", List[
        menu.item("open", "Open…", "CmdOrCtrl+O"),
        menu.check("wrap", "Wrap lines", "", true),
        menu.line(),
        menu.quit(),
    ]),
    menu.edit(),
])
app.on_menu(|id: String, w: alloy.Window| -> () { .. })
let menus = app.menus() // menus.enable("open", false), menus.check("wrap", false), menus.set(..)
```

The standard entries (`quit, close, undo, redo, cut, copy, paste, select_all`, and `edit` for the whole menu) have the system's names
and need no code. Shortcuts are `CmdOrCtrl`, `Ctrl`, `Alt`, `Shift`, `Super` and a key, with `+` between. A window without a frame has
no menu bar, and `o.menu = false` leaves it out elsewhere.

A menu at the pointer: `call.window` names the window whose page asked.

```eider
app.command_with("context", |_: types.Empty, call: command.Call| -> Result[types.Empty, String] {
    windows.named(call.window).popup(List[menu.item("rename", "Rename", "")])
    Ok(types.Nothing)
})
```

```js
addEventListener('contextmenu', (event) => { event.preventDefault(); alloy.invoke('context') })
```

## Dialogs

```eider
import alloy.dialog

let mut ask = dialog.open("Open a note")
ask.filters = List[(String.from("Notes"), List[String.from("*.txt"), String.from("*.md")])]
ask.many = true
let files = window.pick(ask)            // List[scope.File], empty when the user cancelled
let text = files[0].read()?             // and .write(bytes), .name, .path
let folder = window.pick_folder("Open a folder")   // Option[scope.Scope]: what is in it, and nothing outside

let answer = window.message(dialog.question("Throw it away?", "It is not saved.", List[String.from("Discard"), String.from("Keep")]))
```

`dialog.save(title, name)` goes to `pick` too. The app needs no `uses fs` for any of these: what the user chose is what it may use
([security.md](security.md#files-that-the-user-chooses)). `window.choose(ask)` gives only the paths, also for `dialog.folder(title)`. `answer` counts the buttons from 0, and is -1 when the
dialog was closed; Enter is the last button. They are modal to their window. Call them in handlers: before `run` there is no window.

## The clipboard

```eider
let clipboard = app.clipboard()
clipboard.set_text("..")
let text = clipboard.text()                 // Option[String]
let picture = clipboard.read("image/png")   // Option[List[u8]]
clipboard.write(List[(String.from("text/plain"), plain), (String.from("text/html"), html)])
```

## Dropped files

```eider
app.on_files(|paths: List[String], w: alloy.Window| -> () { .. })
```

`scope.file(path)` makes each a file to read and write. With it, files that the user drops on a window come to the app with their paths, and the page does not see that drop. Without it the
page gets the drop as in a browser: contents, no paths.

## Files dragged out of the page

The page says that a drag begins, and the app which files it is about. Other programs get copies.

```js
row.draggable = true
row.addEventListener('dragstart', (event) => { event.preventDefault(); alloy.invoke('drag', note.id) })
```

```eider
app.command_with("drag", |id: String, call: command.Call| -> Result[types.Empty, String] {
    windows.named(call.window).drag(List[path_of(id)])  // whole paths, of files that are there
    Ok(types.Nothing)
})
```

Answer quickly: when the user has let go of the button before `drag`, nothing happens. Never take a path from the page.
