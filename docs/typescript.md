# Commands in TypeScript

```sh
alloy new react notes --typescript    # or html, vue, solid, svelte, preact, lit
```

The app's commands are then in `backend/main.ts`. Its windows, menus and the rest of the desktop stay in `main.ei`. This is new in Alloy 0.12.3, and runs on **Linux and
on macOS with Apple silicon, not on Windows yet**.

```ts
import { readFileSync, writeFileSync } from 'node:fs'
import { backend, dirs, refuse } from './alloy'

export default backend({
  commands: {
    save(text: string) {
      if (!text) throw refuse('There is nothing to save.')
      writeFileSync(`${dirs.data}/note.txt`, text)
    },
    load: () => readFileSync(`${dirs.data}/note.txt`, 'utf8'),
  },
})
```

```ts
await alloy.invoke('save', 'Milk')  // in the page, as with a command in Eider
await alloy.invoke('save', 42)      // does not compile: the types come from backend/main.ts
```

An app that is there already gets a backend with one line in `alloy.toml`, `backend = "backend/main.ts"`, and that file. The build writes `backend/alloy.ts` beside it.
For Node's types add `@types/node`, and `"node"` to `types` in `tsconfig.json`.

## What a command is

A function with one argument or none. It may be `async`. What it returns goes to the page as JSON: a `Date` arrives as a string, and nothing as `null`.

| In the command | In the page |
|---|---|
| `throw refuse(value)` | an error of the kind `error` with the value as `data`, and as `message` if it is a text. For what a user can cause |
| any other `throw` | the kind `crash`. It goes into the app's [reports](shipping.md#reports), and `alloy crash` shows the line in your source |

The second argument has `signal`, an `AbortSignal` that fires when the page cancels the call or is left, and `window`, the name of the window that asks.

TypeScript's types are gone when the app runs. To check what a page sends, use `checked` with a schema of Zod, Valibot, ArkType or whatever else follows
[Standard Schema](https://standardschema.dev). What does not fit is an error of the kind `argument`:

```ts
rename: checked(z.object({ id: z.number(), name: z.string() }), ({ id, name }) => { .. }),
```

Commands in Eider and in TypeScript can be in one app. If two have the same name, the one in Eider is called, and the app says so on its standard error. `app.grant`
([security.md](security.md#what-each-window-may-use)) is for both.

## What it may reach

The backend reads and writes the app's own directories, `dirs.data`, `dirs.config`, `dirs.cache` and `dirs.state`, and **nothing else**: no other files, no network, no other programs.
What it needs beyond that is in `alloy.toml`:

```toml
backend_allow = "net:api.example.com read:~/Music"
```

| | |
|---|---|
| `net`, `net:<host>`, `net:<host>:<port>` | the network, or one host |
| `read:<path>`, `write:<path>` | files below a path, which begins with `/` or `~/`. `write` is for reading too. The directory has to be there when the app starts |
| `run` | other programs, which are not held to any of this |
| `workers` | worker threads |

`alloy caps` lists these, and with an `alloy.caps` a new one stops `alloy build` until you accept it. A command that wants more than it may fails, and `alloy crash` names the line of `alloy.toml` that
would allow it. bao, which runs the backend, refuses these calls by itself; where the Linux kernel has Landlock, that holds the process to its files as well.

## How it runs

- The backend is a process of its own, run by [bao](https://github.com/eider-lang/eider-bao), which has most of Node's modules. The build downloads bao once, checks its SHA-256, and puts it beside the app.
  `ALLOY_BAO` names another one.
- All that `backend/main.ts` imports, also from `node_modules`, becomes one script inside your program. Packages with native code (`.node` files) do not work.
- If it ends, its calls fail and it starts again, up to three times within a minute. It ends with the app.
- `alloy dev` starts only the backend again when its code changes. The window stays as it is, and so does what the page has in memory.
- `alloy test` tests it like any other command, with directories of their own for each test file.

## What it costs

Measured on Linux, x86-64, with bao 0.0.13: 82 MB on the disk and about 30 MB in a `.deb`, about 66 MB of memory, and 25 to 35 ms until it answers. A call takes about 1 ms, where one to Eider takes 0.6 ms.
An app without a backend in TypeScript has none of that.

## Not there yet

Streams, events and binary data from TypeScript, windows, menus and dialogs from TypeScript, and Windows ([#43](https://github.com/eider-lang/eider-alloy/issues/43)). Until then those are in `main.ei`.
