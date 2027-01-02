# From nothing to an app that updates itself

This builds Notes, a small app that keeps notes, searches them and exports them. The finished one is [examples/notes](../examples/notes); CI builds it and
runs its tests. You need Linux, macOS or Windows, and to know no Eider: what is new is said as it comes.

## 1. Start

```sh
curl -fsSL https://raw.githubusercontent.com/eider-lang/eider-alloy/main/install.sh | sh
alloy new html notes      # or react, vue, solid, svelte, preact, lit
cd notes && alloy dev
```

The first line offers to install what is missing; [more about that](tools.md#install). `web/` is the page, plain HTML and JavaScript here. `main.ei` is the app's core, in Eider. `alloy dev` follows changes of both.

## 2. A command

The page can do only what the core offers it. This offers `list`:

```eider
@[derive(Serialize, Deserialize, Typed), types.ts(name = "Note")]
type Note = { id: u32, text: String }

app.command("list", |search: String| -> Result[List[Note], String] {
    let mut out: List[Note] = List.new()
    for n in notes.all()? { if strings.contains(n.text, search) { out.push(n) } }
    Ok(out)
})
```

```js
const notes = await alloy.invoke('list', 'milk') // [{ id: 1, text: 'milk' }]
```

`|search: String| -> .. { .. }` is a function without a name. It returns `Ok(value)`, which the promise resolves to, or `Err(reason)`, which rejects it. `?` hands an
error on to the caller. A template with TypeScript gets the types of all commands from the build: [commands.md](commands.md).

## 3. Files

```eider
let place = scope.dir(app.system().dirs().data)   // ~/.local/share/<app.id>
place.create()?
place.write(String.from("notes.json"), bytes)?
```

Set `app.id` first, and never change it: it names those directories. A scope reaches nothing outside of its directory, whatever name the page sends:
[security.md](security.md#files-that-a-page-names). Handlers run beside each other, so two that change the same file take turns with a `sync.lock`, as in the example.

## 4. Something of the desktop

```eider
app.command_with("export", |none: types.Empty, call: command.Call| -> Result[Option[String], String] {
    let files = windows.named(call.window).pick(dialog.save("Export the notes", "notes.txt"))
    if files.len() == 0 { return Ok(None) }          // the user closed the dialog
    files[0].write(text.bytes())?                    // that file, and nothing beside it
    Ok(Some(files[0].path))
})
```

The handler waits for the user, and the window goes on. There are also [menus and the clipboard](desktop.md), [notices, the tray, links and
secrets](system.md), and [more windows](windows.md).

## 5. Somebody else's part

Notes keeps an unfinished note with the extension `store`, an ordinary Eider package: a dependency in `eider.toml`, and one line, `store.add(inout app)`.
[extensions.md](extensions.md) says how to write one.

## 6. Tests

`tests/notes.test.js`:

```js
test('exports to the file that the user chooses', async (app) => {
  await app.answer('target/exported.txt')   // in place of the user, in the next dialog
  await app.click('Export')
  await app.see('Written to target/exported.txt')
})
```

`alloy test` runs that in the real app, in a real window: [tools.md](tools.md#tests).

## 7. Ship it

```sh
alloy caps --accept       # what the app and its packages can reach; from now on a build fails when that grows
alloy package deb         # or rpm
```

For updates, make a key once, put its public half into the app, and upload what `alloy release` writes to any web server: [shipping.md](shipping.md#updates).

What Alloy cannot do yet, and when to take something else: [compare.md](compare.md).
