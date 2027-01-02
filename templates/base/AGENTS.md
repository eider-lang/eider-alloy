# NAME

A desktop app made with [Alloy](https://github.com/eider-lang/eider-alloy): the page in `PAGEDIR/` runs in the system's web engine, and CORE: `await alloy.invoke('greet', 'Ada')`.

| | |
|---|---|
FILES
| `PAGEDIR/` | the page |
| `tests/*.test.js` | tests that use the app as a person does |
| `alloy.toml` | the app's id, name and icon. Never change the id of an app that people use |
| `eider.toml` | the version and the packages |

## Work on it

```sh
alloy dev                # runs the app and follows changes; leave it running, in the background or another terminal
alloy test               # after each change
alloy crash              # the last thing that went wrong: where, and how to fix it
alloy build              # target/NAME
```

Add `--json` to get results that a program can read: a failed test has its file, line and what the page showed, and code that does not build has a list
`problems` with the file, line and fix of each.

## See and use the running app

While `alloy dev` runs, also on a machine without a display:

```sh
alloy page look                    # the text, and the controls with the names that click and type take
alloy page type Name Ada
alloy page click Greet             # then prints what the page has become, and what the console said
alloy page picture /tmp/app.png    # what it looks like
alloy page accessible              # what keeps people from using it with a screen reader or without a mouse, and how to fix it
alloy page console
alloy page calls                   # what the page called: arguments, times, errors, steps (`call.step`, for what is slow in a handler), and what still runs
alloy page call greet '"Ada"'      # a command of the core, with its argument as JSON
alloy page eval 'document.title'
```

In a container where the app ends with `bwrap: ...`, WebKit's sandbox cannot start: `export WEBKIT_DISABLE_SANDBOX_THIS_IS_DANGEROUS=1`, there and for tests only.

Look at the app after a change of the page. Do not say that something works before `alloy page` or `alloy test` has shown it.

## Rules

RULES
- Eider has no implicit conversions, and a function says what it can reach: one that writes files needs `uses fs`. The compiler's `fix:` and `help:` lines are right.
- `alloy.caps`, if it is there, is what the app's packages may reach. Ask before you run `alloy caps --accept`.
HELPERS- Add a test to `tests/` for each thing that a user can do. A test that fails has a picture of the window; look at it. A test can also answer dialogs, read the clipboard and notices, and set the time: [Tests](https://github.com/eider-lang/eider-alloy/blob/main/docs/tools.md#tests).
- Everyone has to be able to use the page: call `await app.accessible()` in the tests, also where a dialog or an error is open. It says how to fix what it finds.
- For files that the user chooses use `window.pick(..)` in the core, not paths from the page.

More: [commands](https://github.com/eider-lang/eider-alloy/blob/main/docs/commands.md), [windows](https://github.com/eider-lang/eider-alloy/blob/main/docs/windows.md),
[the command](https://github.com/eider-lang/eider-alloy/blob/main/docs/tools.md), [Eider's language](https://github.com/eider-lang/eider-lang/tree/main/docs/site).
