# The `alloy` command

```sh
curl -fsSL https://raw.githubusercontent.com/klxdev/eider-alloy/main/install.sh | sh
alloy new react notes     # or html, vue, solid, svelte, preact, lit
cd notes
alloy dev
```

The installer builds the command on your machine, into `~/.local/share/alloy` and `~/.local/bin`. It needs [Eider](https://github.com/klxdev/eider-lang) 0.10 and
clang. `alloy doctor` says what else is missing, with the command that installs it. In a checkout of Alloy, `sh scripts/alloy.sh` is the same command.

| | |
|---|---|
| `alloy new <framework> <directory>` | an app from a template. It uses Alloy's release from GitHub; in a checkout, or with `--local`, the Alloy beside the command |
| `alloy dev` | the app, following your changes |
| `alloy build` | `target/<name>`, a single program. With `--dev` one that shows `ALLOY_DEV_URL` |
| `alloy run` | builds it and runs it |
| `alloy types` | the app's commands as TypeScript |
| `alloy package deb`, `rpm` | a package for the system: [shipping.md](shipping.md) |
| `alloy key`, `alloy release` | signed updates: [shipping.md](shipping.md#updates) |
| `alloy caps` | which package can reach files, the network, C and the like |
| `alloy doctor`, `alloy schema`, `alloy version` | |

They take the app's directory as an argument, or use the one you are in. `--json` makes `new`, `build`, `caps` and `doctor` answer in one line for other programs.

## While you develop

`alloy dev` starts the page's dev server, builds the app without optimization and opens it. A change of the page is the dev server's hot reload. A change
of the Eider code builds and starts the app again, in one to two seconds on the machine it was measured on; its windows keep their size, not their place or what the page had in memory. A page
without a package.json is part of the program, so it works the same way.

Code that does not build leaves the old app running, with the error over its page. Right-click for WebKit's inspector. `ALLOY_CONSOLE=1` prints the page's console.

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
