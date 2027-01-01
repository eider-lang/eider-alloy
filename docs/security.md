# What Alloy protects from what

An app has two halves: the page, which shows things that may come from strangers, and the Eider code, which can do what the app needs.
Most of what follows keeps the first from doing the work of the second.

## Who might attack, and what stops them

| Who | What they try | What stops it | Tested by |
|---|---|---|---|
| **Text that becomes a script** in the page | Run code, send data away | The Content-Security-Policy that goes with every file: only the app's own scripts, no `eval`, no requests to elsewhere ([web.md](web.md#what-a-page-may-do)) | `scripts/smoke.sh` |
| **The same, when it does run** | Call the app's commands | It can call what its window was granted, and no more: `app.grant`, below. Arguments are checked against their types | `scripts/smoke.sh`, `tests/session.ei` |
| **A frame** in the page, from anywhere | Call the app's commands | The bridge is in the top page only, and each message carries a secret that a frame does not know | `scripts/smoke.sh` |
| **A page from elsewhere** | Take the place of the app's page | The window stays on the app's own address; new windows are refused | `scripts/smoke.sh` |
| **A name of a file** from the page | Reach files that the app did not mean | `alloy.scope`, below | `tests/scope.ei`, `tests/dev/desk.test.js` |
| **An npm package** in the page | All of the above | The same limits: it is code of the page | |
| **An Eider package** in the backend | Read files, use the network | Eider's compiler refuses what a package was not granted, and `alloy build` stops when a package can do more than `alloy.caps` says ([tools.md](tools.md#what-an-app-can-reach)) | `scripts/tools.sh` |
| **An npm package** in a backend in TypeScript | Read files, use the network, start programs | bao refuses what `backend_allow` does not name; by default only the app's own directories are open ([typescript.md](typescript.md#what-it-may-reach)) | `scripts/templates.sh` |
| **Another program** of the same user | Read secrets | `system.keep` puts them into the desktop's keyring. On most Linux desktops any program of the user can ask an open keyring | `scripts/system.sh` |
| **Whoever holds the network or the update server** | Send a false update, or an old one | Each is signed with a key of the app's maker, with its version ([shipping.md](shipping.md#updates)) | `scripts/updates.sh` |

## What each window may use

The first window, "main", may use everything. **Any other window may use nothing** until the app says what:

```eider
app.grant("viewer", List["read", "saved", "/thumbnails/"]) // a command, an event, a path of `provide`
app.grant("main", List["read", "write", "saved"])          // now "main" is limited too
```

A name that does not exist stops the build. A call that was not granted rejects with the kind `denied`; an event that was not granted does not
arrive. Any window can load the files of the web directory: do not put secrets there.

## Files that a page names

A name from the page is not a path to trust. `alloy.scope` opens files below one directory and nowhere else:

```eider
import alloy.scope

let notes = scope.dir(app.system().dirs().data)
app.command("read", |name: String| -> Result[String, String] { Ok(utf8.lossy(notes.read(name)?)) })
app.provide("/pictures/", |name: String| -> Option[assets.Answer] { pictures.give(name) })
```

`read`, `write`, `list`, `remove`, `make_dir` and `give`. The kernel does the check while it opens the file, so `..`, whole paths and links that lead out are
refused, also when somebody swaps a link in at the right moment. It needs Linux 5.6.

### Files that the user chooses

A dialog is the user's consent for one file. `Window.pick` gives a `scope.File`, which reads and writes that file and nothing beside it, and
`Window.pick_folder` a scope. When the page is to come back to a file, give it an id instead of the path:

```eider
let chosen = scope.choices()
app.command_with("open", |_: types.Empty, call: command.Call| -> Result[List[scope.Chosen], String] {
    let mut out: List[scope.Chosen] = List.new()
    for f in windows.named(call.window).pick(dialog.open("Open")) { out.push(chosen.add(f)) }
    Ok(out)                                                          // [{ id, name }] in the page
})
app.command("read", |id: String| -> Result[String, String] { Ok(utf8.lossy(chosen.get(id)?.read()?)) })
app.provide("/chosen/", |id: String| -> Option[assets.Answer] { chosen.give(id) })  // <video src="/chosen/ID">
```

An id is random, so the page can only name what the user has chosen. It is good until `chosen.forget(id)` or the end of the app; to open a file again after the
next start, keep its `path` in the app's own data and use `scope.file(path)`. A chosen link is the file that it leads to at that moment (Windows opens no
link). `write` replaces the file as a whole, leaves it its rights, and refuses one that the user may not write.

### Without `uses fs`

An app that never says `uses fs` cannot open files in any other way: then a handler that forgets the check does not compile. `alloy caps`
shows whether that is so.

`app.provide` answers addresses of the app's own. An answer is `assets.Bytes(kind, body)`, `assets.Disk(path)` or what `Scope.give` gives; a page can ask for
parts of it, as a video does.

In a backend in TypeScript, `dialog.open` gives the same: the backend cannot open the file by its path, and the app reads and writes it ([typescript.md](typescript.md#dialogs-and-the-files-that-the-user-chooses)).
The backend can open windows and grant them what it has, so an npm package in it can do that too. It cannot choose a file in the user's place.

## What Alloy does not stop

- **Faults in the webview.** They are fixed by the system's updates. WebKit runs pages in a process of their own, in a sandbox, unless
  `WEBKIT_DISABLE_SANDBOX_THIS_IS_DANGEROUS=1` turns that off, which this repository does only for tests in containers.
- **Code with `ffi`.** It is C, or as good as C, and can do anything. Alloy itself has it, because it calls GTK and WebKit.
- **The app's own process** is not confined by the system: a fault in C code there reaches what the user can reach
  ([#41](https://github.com/eider-lang/eider-alloy/issues/41)).
- **`fs` is all files.** The compiler does not know which ones; scopes do.
- **A machine or an account that somebody else controls already.**
- **Development.** Under `alloy dev` the pages come from a dev server, with its headers and not Alloy's, and the inspector is on.
