# Commands, streams and events

What a page can ask of the app, and what the app can tell the page. Every type is an Eider type; the build writes the TypeScript.
Commands can also be written in TypeScript: [typescript.md](typescript.md).

## Commands

```eider
import alloy.types
import std.serialization

@[derive(Serialize, Deserialize, Typed), types.ts(name = "Note")]
pub type Note = { id: u32, title: String, done: Option[bool] }

app.command("rename", |note: Note| -> Result[Note, String] { .. })
```

```ts
const note = await alloy.invoke('rename', { id: 1, title: 'Milk' }) // note: Note
```

A handler takes one value; for several, make a record. For none, take `types.Empty`: `alloy.invoke('reload')`. Handlers run beside each
other, never on the UI thread, 256 at once.

| Eider | TypeScript |
|---|---|
| integers, floats | `number` |
| `bool`, `String` | `boolean`, `string` |
| `List[T]`, `Map[String, T]` | `Array<T>`, `Record<string, T>` |
| `Option[T]` | `T \| null`; as a field it may also be missing |
| a record | an object |
| a variant | a union |
| `types.Empty` | `void` |

`types.ts(name = "..")` gives a type its name in TypeScript; without it the type is written out where it is used. JavaScript has no
integers beyond 2^53: an answer with one fails instead of arriving rounded, so send those as `String`.

## When a call fails

The promise rejects with an `AlloyError`:

| `kind` | |
|---|---|
| `error` | The handler returned `Err`. `data` is that value, of any type you like |
| `argument` | The argument does not fit its type; `message` names the field. The handler did not run |
| `crash` | The handler trapped. The app goes on |
| `unknown` | There is no such command |
| `denied` | The window may not call it: [security.md](security.md#what-each-window-may-use) |
| `busy` | More than 10,000 calls wait already |

## Cancelling

```ts
const stop = new AbortController()
const found = alloy.invoke('search', 'milk', { signal: stop.signal })
stop.abort()
```

The promise rejects at once. The handler goes on unless it looks, with `command_with`:

```eider
import alloy.command

app.command_with("search", |text: String, call: command.Call| -> Result[List[Note], String] {
    for file in files {
        if call.cancelled() { return Ok(List.new()) }
        ..
    }
})
```

`cancelled` is also true when the page was left or loaded again, and when the app ends. Handlers then have two seconds.

## Streams

```eider
app.stream("count", |to: i32, out: command.Sink[i32]| -> Result[(), String] {
    for i in 0..to {
        if !out.send(i) { break }
    }
    Ok(())
})
```

```ts
for await (const n of alloy.stream('count', 1000)) { .. }
```

`send` waits while the page is slow, and is false when nobody reads any more: leaving the loop ends the stream.

## Events

```eider
let changed: alloy.Event[Note] = app.event("changed")
changed.emit(note) // from any handler
```

```ts
const off = alloy.on('changed', (note) => { .. })
```

Events go to whoever listens at that moment. For one answer to one question, use a command.

## Binary data

```eider
app.binary("thumbnail", |picture: List[u8]| -> Result[List[u8], String] { .. })
```

```ts
const small = await alloy.binary('thumbnail', file) // a Blob, an ArrayBuffer or a typed array in, a Uint8Array out
```

The bytes go through the engine's request path as they are, without JSON. A command's JSON may have 64 MB.

## The TypeScript

A build writes `src/alloy/commands.d.ts` when the app has a `src/alloy`, which it makes itself for an app with a backend in TypeScript; `alloy types` prints it. For it the
build runs your `app_main` up to `app.run()`: open files and start work in handlers or after a check, not before `run`, if a build
must not do it. Commit the file, so that editors know the types in a fresh checkout.
