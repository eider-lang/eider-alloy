# The `alloy` command

```sh
curl -fsSL https://raw.githubusercontent.com/eider-lang/eider-alloy/main/install.sh | sh
alloy new react notes     # or html, vue, solid, svelte, preact, lit
cd notes
alloy dev
```

## Install
The installer builds the command on your machine, into `~/.local/share/alloy` and `~/.local/bin`. What is missing it offers to install, and asks first:

- [Eider](https://github.com/eider-lang/eider-lang) 0.14, with Eider's own installer, which checks its signature, into `~/.eider`. One that you have, from mise for instance, is used as it is.
- clang and the web engine, WebKitGTK 6.0 or 4.1, with the system's package manager and `sudo`. No development packages. macOS and Windows have the engine.
- On a machine without a desktop, such as a container: Xvfb, for a display that nobody sees.

`curl .. | sh -s -- --deps` does all of it without a question, for scripts and agents. Later, `alloy doctor` says what is missing and `alloy doctor --install` gets it.
[Windows](on-windows.md) needs Eider first. In a checkout of Alloy, `sh scripts/alloy.sh` is the same command.

## Commands
| | |
|---|---|
| `alloy new <framework> <directory>` | an app from a template. It uses Alloy's release from GitHub; in a checkout, or with `--local`, the Alloy beside the command. `--typescript`: with its commands in TypeScript ([typescript.md](typescript.md)) |
| `alloy dev` | the app, following your changes |
| `alloy build` | `target/<name>`, a single program. With `--dev` one that shows `ALLOY_DEV_URL` |
| `alloy run` | builds it and runs it |
| `alloy page` | looks at the running app and uses it: [below](#see-and-use-the-running-app) |
| `alloy test` | runs `tests/*.test.js` in the app: [below](#tests) |
| `alloy crash` | what went wrong, where, and how to fix it: [below](#crashes) |
| `alloy types` | the app's commands as TypeScript |
| `alloy package deb`, `rpm`, `app`, `dmg`, `exe` | a package for the system: [shipping.md](shipping.md) |
| `alloy key`, `alloy release` | signed updates: [shipping.md](shipping.md#updates) |
| `alloy caps` | which package can reach files, the network, C and the like |
| `alloy doctor` | what is missing on this machine, and the command that installs it; with `--install` it runs them |
| `alloy schema`, `alloy version` | |

They take the app's directory as an argument, or use the one you are in. `--json` makes all but `dev` and `run` answer in one line for other
programs; code that does not build then has a list `problems`, with the file, line, message and fix of each. `alloy new` writes an `AGENTS.md` that tells coding agents
how to work on the app.

## While you develop

`alloy dev` starts the page's dev server, builds the app without optimization and opens it. A change of the page is the dev server's hot reload. A change
of the Eider code builds and starts the app again, in one to two seconds on the machine it was measured on; its windows keep their size, not their place or what the page had in memory. A page
without a package.json is part of the program, so it works the same way.

Code that does not build leaves the old app running, with the error over its page. Right-click for WebKit's inspector. `ALLOY_CONSOLE=1` prints the page's console.

**Ctrl+Shift+L** in the app's window opens a panel with every call of the page: the command, its argument and answer, how long the handler ran, and its error. Those that still run count on, and
those that took 100 ms or more stand out. It is only there under `alloy dev`; `alloy page calls` prints the same.

To see what was slow in a handler, name its parts. `call` is what a handler of `command_with` gets; a stream's `Sink` has `step` too:

```eider
app.command_with("open", |id: u32, call: command.Call| -> Result[Order, String] {
    let order = call.step("order", || db.order(id))?
    let mut lines: List[Line] = List.new()
    for l in order.lines { lines.push(call.step("line", || db.line(l))?) }
    Ok(shown(order, lines))
})
```

```text
call open(7): 312.4 ms, 1 bytes in, 2048 out
  order: 4.1 ms
  line: 307.0 ms in 120 times, the longest 9.8 ms
```

In TypeScript it is `const order = await step('order', () => db.order(id))`, with `step` from the command's second argument. Steps of one name are added up, so many small
queries show too. Alloy cannot name them by itself: Eider does not tell for which call a piece of code runs. In a released app nothing is timed, unless `ALLOY_TRACE` is set.

`ALLOY_TRACE=1` prints every call when it has ended, in any build: its window, how long it waited for a thread, how long the handler ran, its steps, and the sizes. It also says
when the window's own thread was busy for more than 50 ms with Alloy's work; what GTK and WebKit do by themselves is not counted.

```text
alloy: call list: 12.4 ms, 6 bytes in, 2048 out
alloy: call export from settings: 0.3 ms after 5.0 ms of waiting, 2 bytes in, 61 out, an error
```

## See and use the running app

While `alloy dev` runs, `alloy page` works on the page that it shows. It is for coding agents, for scripts, and for a quick look. Without a display `alloy dev` makes one, with Xvfb.

```text
$ alloy page click Greet
notes (alloy://app/)

Name
Hello, Ada.

  text "Name" = "Ada"
  button "Greet"
```

| | |
|---|---|
| `look` | the text of the page, and its controls by the names that the others take |
| `click <at>`, `type <at> <text>`, `press <key> [at]`, `wait <text>` | as in [tests](#tests). They print the page as it is afterwards, and what the console said meanwhile |
| `picture <file.png>` | what can be seen of the page |
| `accessible [except]` | what keeps people from using it, and how to fix that: [below](#can-everyone-use-it). It exits with 1 when there is something |
| `console` | the last 500 lines |
| `calls` | the last 500 calls to the app: argument, time, sizes and error, and those that still run. With `--json` the answers too |
| `call <command> [json]` | calls a command of the app |
| `eval <javascript>` | the value of an expression; it may use `await` |

`--window=settings` is another window than `main`, `--in=<directory>` another app than the one you are in. A text that begins with `--` goes after a `--` of its own.
Passwords are not in what `look` prints, but they are in a picture if the page shows them. A program from `alloy build` answers none of this.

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
real one. It exits with 1 when a test fails. The same file runs on Linux, macOS and Windows. On Linux without a display it makes one, with Xvfb.

| | |
|---|---|
| `click(at)`, `type(at, text)`, `press(key, at)`, `find(at)` | `at` is what a control is called, its label or its text, or a CSS selector. They wait up to five seconds until it is there |
| `see(text)`, `gone(text)`, `wait(condition)` | wait until the page shows a text, does not, or the condition holds |
| `answer(path)`, `answer([paths])`, `answer(number)` | what the next dialog answers: files, or a button. A dialog without an answer is closed |
| `menu(label)` | chooses an entry of the menu bar, of a menu that the app has opened at the pointer, or of that in the tray |
| `drop(path, ..)`, `open(path or link, ..)` | drops files on the first window, for an app that takes them, or opens them with the app |
| `links()` | the addresses that the app has opened in the browser, since this file of tests began |
| `picture(name)` | writes what the window shows into `target/<app>.build/pictures/`, and gives the path of the PNG |
| `console()` | what the page has told its console in this test: `[{ level, text }]` |
| `clipboard()`, `clipboard(text)` | the text on the clipboard, or puts one there |
| `notices()` | the notices that the app shows: `[{ number, title, body, actions }]` |
| `notice(title)`, `notice(title, button)` | clicks one, or one of its buttons by its id |
| `clock('2030-12-24T18:00')` | from now on it is that time for `Date` in the page, until the test ends. Timers, and the time in the core, go on as always |
| `accessible()`, `accessible(except)` | fails when something keeps people from using the page as it is now: [below](#can-everyone-use-it). `except` is a CSS selector of what to leave out |
| `equal(got, wanted)` | compares two values as JSON |

`alloy.invoke` is there too, for tests of the core alone. Clicks and keys are events of the page, not of a real mouse and keyboard, so the browser's own keys, menus and window borders
are not tested. A page that is loaded again ends its tests. A program from `alloy build` has no way to run tests.

In a container, WebKit's own sandbox may not start. `WEBKIT_DISABLE_SANDBOX_THIS_IS_DANGEROUS=1` turns it off; use it for tests only.

In a test the app has a clipboard of its own, the desktop shows none of its notices, and no browser opens its links: the test does not touch what you are doing.

A test that fails says where: `tests/app.test.js:5`, what the page told its console, and where a picture of the window is. With `--json` it also has the text of the page.

### Can everyone use it?
Many people use an app with a screen reader, without a mouse, or with weak eyes. `app.accessible()` in a test, and `alloy page accessible` while `alloy dev` runs, look at the page as it
is at that moment:

```text
2 things keep people from using this page with a screen reader, the keyboard, or weak eyes:
  <button class="icon">, and 3 more like it
    it has no name: a screen reader says only what kind of control it is
    at: #notes > li:nth-of-type(1) > button
    fix: text in it, or aria-label="what it does" when it shows only an icon
  <p class="hint"> "Nothing here yet"
    its text is #999999 on #ffffff, a contrast of 2.84; it needs 4.5 to be read
    at: body > main > p
    fix: a text color such as #757575, or another background
```

| `rule` | |
|---|---|
| `name` | a control without a name |
| `keyboard` | what can be clicked, but not reached with the Tab key |
| `hidden` | what the Tab key reaches, but a screen reader does not |
| `contrast` | text that is too pale for its background, by the numbers of WCAG 2 AA |
| `picture`, `label` | a picture that nothing describes, and a label for a field that is not there |
| `language`, `title` | a page that says neither |

With `--json`, `alloy page accessible` has them as a list `problems`, each with its `rule`, `at`, `why` and `fix`. It tells only what is surely wrong: text on a picture or a gradient, for one, is left out. So
"nothing found" is a beginning, not a proof. Open what opens (a menu, a dialog, an error) and check again there, and try the app once with a screen reader and without the mouse.

## Crashes

```text
$ alloy crash
notes 1.2.0: it asked a list for an item that the list does not have.

  main.ei:13
    11      app.command("open", |i: i32| -> Result[String, String] {
    12          let all = notes.all()
  > 13          Ok(all[i as usize])
    14      })

It came from the command "open", from the page, at 2026-12-29T22:08:26Z.

How to fix it
  Check the index first: `if i < list.len() { .. }`.
  If the page sends the index, answer a wrong one with `return Err(String.from(".."))`: the page can show that.
  Then run: alloy test
```

`alloy dev` prints this when it happens. `--all` has all that the app's [reports](shipping.md#reports) keep, and `--log=reports.log` reads the file that a user has sent you.
Alloy gives advice for the causes that it knows, those that Eider and the page's engine name; otherwise it says that it does not know the cause, and where to look.

A function that calls itself without end is found as well, in a handler or elsewhere: the stack is full, the app ends, and `alloy crash` names the function.

A crash in native code, a C library or the system's own, has the function and the line in your source from which it was called:

```text
notes 1.2.0: native code used an address that is 0, or next to it: it was given nothing where it needs something.

  main.ei:14
    13  fn number_at(at: u64) -> i32 uses ffi {
  > 14      let n = unsafe { atoi(at) }
    15      n + 1

It came from `number_at`, which called atoi in libc.so.6, at 2026-12-30T00:11:15Z.
```

- `alloy package` and `alloy release` keep the lines of each build in `target/symbols/`, because the program that users get has none. **Keep that directory** as long as people use the version: without it a report has no lines.
- Under `alloy dev` the line is found by the function's name. If the function calls the same C function more than once, you get where the function begins.
- Which of your functions called that one is not known yet, and a stack that is full, from a function that calls itself without end, is reported only as `app`. The lines need `addr2line` on Linux (the package binutils), `dsymutil` and `atos` on macOS and `llvm-addr2line` on Windows, which come with the compilers.

## alloy.toml

What the system has to know about an app. All of it is optional, and a misspelled key is an error.

```toml
id = "org.example.notes"   # app.id; never change it: settings and the pages' storage are found by it
name = "Notes"
```

| Key | |
|---|---|
| `id` | the app's name for the system. Packages, updates, notices and settings need it |
| `name`, `description`, `publisher`, `homepage`, `license` | for people: menus, installers and package managers show them |
| `program` | the name of the program, its packages and its updates: `target/notes`, `notes_1.2.0_amd64.deb`. Without it that is the name of the app's directory. Letters, digits, `-`, `_`, `+` and dots; a Linux package has small letters, and `-` for `_` |
| `replaces` | what `program` was before: [another name for an app that is out](shipping.md#another-name-for-an-app-that-is-out) |
| `icon` | a square PNG, best with 1024 pixels: macOS and Windows take nothing else |
| `linux_icon` | another one for Linux, such as an SVG. Without it Linux gets `icon`, of any size |
| `categories`, `links`, `files` | where menus show the app, and what it opens |
| `programs` | programs that come with the app: [below](#more-than-one-program) |
| `backend`, `backend_allow` | commands in TypeScript, and what they may reach. With `links` or `files` such an app runs once: [typescript.md](typescript.md) |
| `build`, `dev`, `dev_url` | how the page is built, and its dev server |

`alloy schema` gives them as a JSON schema, for editors. The version is that of `eider.toml`, and `app.system().version` in the code.

### More than one program

A command line tool or a helper that the app starts:

```toml
programs = "../cli/target/tool ../helper/target/helper"
```

They are files, from the app's directory on, with spaces between them, so no path can have a space in it. On Windows `.exe` may be left out. Alloy does not build them: build them first, and a missing one is an error. `alloy build` and
`alloy dev` copy them beside the app, `alloy package` packs them, and an update replaces them together with the app. The app finds one by its name:

```eider
let tool = app.system().beside("tool")? // its path, or an error when it is not there
```

To start it is up to your code, with `std.proc`.

## What an app can reach

Eider's compiler knows which function uses files, the network or C, also in the packages that an app depends on:

```text
$ alloy caps
notes can use threads: app_main (main.ei:6)
alloy can use ffi: alloy_app_main (alloy.ei:842)
```

`alloy caps --accept` writes that to `alloy.caps`, which you commit. From then on `alloy build` fails when any package has come to reach more, and names it;
`alloy build --dev` and `alloy dev` do not. `alloy caps --check` only looks. `ffi` is C, which can do anything: a package that has it is limited by nothing else in the list.
What a backend in TypeScript may reach, `backend_allow`, is in it as `backend net:api.example.com`.
