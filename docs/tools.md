# The `alloy` command

```sh
curl -fsSL https://raw.githubusercontent.com/eider-lang/eider-alloy/main/install.sh | sh
alloy new react notes     # or html, vue, solid, svelte, preact, lit
cd notes
alloy dev
```

The installer builds the command on your machine, into `~/.local/share/alloy` and `~/.local/bin`. It needs [Eider](https://github.com/eider-lang/eider-lang) 0.11 and
clang. `alloy doctor` says what else is missing, with the command that installs it. In a checkout of Alloy, `sh scripts/alloy.sh` is the same command.

| | |
|---|---|
| `alloy new <framework> <directory>` | an app from a template. It uses Alloy's release from GitHub; in a checkout, or with `--local`, the Alloy beside the command |
| `alloy dev` | the app, following your changes |
| `alloy build` | `target/<name>`, a single program. With `--dev` one that shows `ALLOY_DEV_URL` |
| `alloy run` | builds it and runs it |
| `alloy test` | runs `tests/*.test.js` in the app: [below](#tests) |
| `alloy types` | the app's commands as TypeScript |
| `alloy package deb`, `rpm`, `app`, `dmg`, `exe` | a package for the system: [shipping.md](shipping.md) |
| `alloy key`, `alloy release` | signed updates: [shipping.md](shipping.md#updates) |
| `alloy caps` | which package can reach files, the network, C and the like |
| `alloy doctor`, `alloy schema`, `alloy version` | |

They take the app's directory as an argument, or use the one you are in. `--json` makes `new`, `build`, `caps` and `doctor` answer in one line for other programs.

## While you develop

`alloy dev` starts the page's dev server, builds the app without optimization and opens it. A change of the page is the dev server's hot reload. A change
of the Eider code builds and starts the app again, in one to two seconds on the machine it was measured on; its windows keep their size, not their place or what the page had in memory. A page
without a package.json is part of the program, so it works the same way.

Code that does not build leaves the old app running, with the error over its page. Right-click for WebKit's inspector. `ALLOY_CONSOLE=1` prints the page's console.

`ALLOY_TRACE=1` prints every call when it has ended, in any build: its window, how long it waited for a thread, how long the handler ran, and the sizes. It also says
when the window's own thread was busy for more than 50 ms with Alloy's work; what GTK and WebKit do by themselves is not counted.

```text
alloy: call list: 12.4 ms, 6 bytes in, 2048 out
alloy: call export from settings: 0.3 ms after 5.0 ms of waiting, 2 bytes in, 61 out, an error
```

## Tests

```js
// tests/app.test.js
test('greets', async (app) => {
  await app.type('Name', 'Ada')
  await app.click('Greet')
  await app.see('Hello, Ada.')
})
```

`alloy test` builds the app and runs each file of `tests/` that ends in `.test.js`, in the page of a new start of the app, whose directories are empty. The core is the
real one. It exits with 1 when a test fails. Without a display it makes one, with Xvfb.

| | |
|---|---|
| `click(at)`, `type(at, text)`, `press(key, at)`, `find(at)` | `at` is what a control is called, its label or its text, or a CSS selector. They wait up to five seconds until it is there |
| `see(text)`, `gone(text)`, `wait(condition)` | wait until the page shows a text, does not, or the condition holds |
| `answer(path)`, `answer([paths])`, `answer(number)` | what the next dialog answers: files, or a button. A dialog without an answer is closed |
| `equal(got, wanted)` | compares two values as JSON |

`alloy.invoke` is there too, for tests of the core alone. Clicks and keys are events of the page, not of a real mouse and keyboard, so the browser's own keys, menus and window borders
are not tested. A page that is loaded again ends its tests. A program from `alloy build` has no way to run tests.

In a container, WebKit's own sandbox may not start. `WEBKIT_DISABLE_SANDBOX_THIS_IS_DANGEROUS=1` turns it off; use it for tests only.

## alloy.toml

What the system has to know about an app. All of it is optional, and a misspelled key is an error.

```toml
id = "org.example.notes"   # app.id; never change it: settings and the pages' storage are found by it
name = "Notes"
```

`alloy schema` lists the others, with what they are for. The version is that of `eider.toml`, and `app.system().version` in the code.

## What an app can reach

Eider's compiler knows which function uses files, the network or C, also in the packages that an app depends on:

```text
$ alloy caps
notes can use threads: app_main (main.ei:6)
alloy can use ffi: alloy_app_main (alloy.ei:842)
```

`alloy caps --accept` writes that to `alloy.caps`, which you commit. From then on `alloy build` fails when any package has come to reach more, and names it;
`alloy build --dev` and `alloy dev` do not. `alloy caps --check` only looks. `ffi` is C, which can do anything: a package that has it is limited by nothing else in the list.
