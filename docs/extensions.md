# Extensions

An extension is an ordinary Eider package with a function that takes the app. There is nothing to register, and no other interface than the one that apps use.
[extensions/store](../extensions/store/store.ei) is one: it keeps texts by key for the page.

```eider
import alloy

pub fn add(inout app: alloy.App) {
    let system = app.system()
    let changed: alloy.Event[Entry] = app.event("store.changed")
    app.command("store.get", |key: String| -> Result[Option[String], String] { .. })
}
```

The app depends on the package and calls `store.add(inout app)` after it has set `app.id`.

- **Names.** Begin those of commands and events with the package's name and a dot.
- **Types.** They go into the app's TypeScript with its own. The page needs no package for them.
- **What it is given.** All of `alloy.App`: commands, events, `app.windows()`, `app.system()`, `app.provide`, `app.allow`. It can also change the menu or
  a handler that the app has set; that is for its documentation to say.
- **What it can reach.** `alloy caps` lists it like any package, and a build fails when a new version has come to reach more. One that uses `alloy.scope` for its files
  needs no `fs`.
- **Who may call it.** The window "main", and others only what the app grants them: `app.grant("settings", List["store.get"])`.
- **Versions.** Take the same Alloy as the app: a dependency on `https://github.com/eider-lang/eider-alloy.git`. The one here has a path, because it lies beside it.

There is no access to the native window yet.
