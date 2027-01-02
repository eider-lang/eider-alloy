# Shipping an app: packages, updates, reports

On Linux, macOS and Windows. An app needs an `id` in `alloy.toml` for all of it ([tools.md](tools.md)).

## Packages

```sh
alloy package deb    # target/notes_1.2.0_amd64.deb: needs `publisher`
alloy package rpm    # target/notes-1.2.0.x86_64.rpm: needs `license`, and the program rpmbuild
```

A package has the program, an entry in the menus and the icon, and depends on WebKitGTK 6.0 or 4.1. `links` and `files` of `alloy.toml` make the
app open those; it gets them through `app.on_opened` ([system.md](system.md)).

**Build on the oldest system that you support.** A program needs the glibc that it was built with, or a newer one. The package says which, so that an older system refuses it and
does not install a program that cannot start.

There is no Flatpak and no AppImage yet ([#33](https://github.com/eider-lang/eider-alloy/issues/33)).

The icon is an SVG or a square PNG of any size. Where `icon` has to be a PNG for macOS and Windows, `linux_icon` can be an SVG.

### More than one program

`programs` of `alloy.toml` names programs that come with the app ([tools.md](tools.md#more-than-one-program)):

| System | Where they are | |
|---|---|---|
| Linux | `/usr/lib/<program>/`, so not in the `PATH` | They are packed as they are, with their symbols. The package needs the newest glibc that any of the programs needs |
| macOS | `Contents/MacOS` in the app | Each is signed before the app is, with the hardened runtime. They have to be real programs: a script there can lose its signature in an update |
| Windows | the app's directory | Signed with `ALLOY_SIGN`. A newer installer replaces them also while they run |

An app with a [backend in TypeScript](typescript.md) has `bao` among them, about 30 MB of the package, and the texts of its licences. An update leaves it as it is while it is the same one.

### Another name for an app that is out

`program` names the program and its packages. To change it later, say what it was: `replaces = "old-name"`. Then the new `.deb` or `.rpm` takes the place of the old package, and the installer for Windows removes
the old program. Without it, Linux refuses the new package, because both have the same entry in the menus. `id` stays as it is.

Updates on Linux and Windows go on under the file name that the user has. **On macOS an app that is installed does not take an update with another `program`:** there, choose the name before the first release, or have your users get the new disk image.

### macOS

```sh
alloy package app    # target/Notes.app
alloy package dmg    # target/notes-1.2.0-arm64.dmg: the app, to be dragged into the applications
```

On a Mac, for the kind of processor it has. The icon has to be a PNG, best with 1024 pixels. macOS knows no `_` in an id: there it is a `-`.

Without a certificate the app is signed for no one. It runs on the Mac that built it; one that has downloaded it refuses to open it, until its user allows it in the settings. For others you need Apple's
developer program: `ALLOY_SIGN="Developer ID Application: Ada Lovelace (TEAMID)" alloy package dmg` signs with its certificate, with the hardened runtime, and then Apple has to check the image:

```sh
xcrun notarytool submit target/notes-1.2.0-arm64.dmg --keychain-profile <profile> --wait
xcrun stapler staple target/notes-1.2.0-arm64.dmg
```

Alloy's tests have no certificate, so these last steps are not tested.

### Windows

```sh
alloy package exe    # target/notes-1.2.0-x64-setup.exe: an installer
```

On Windows, with [NSIS](https://nsis.sourceforge.io) (`winget install NSIS.NSIS`), and for the kind of processor it runs on. The icon has to be a PNG of at most 1024 pixels.

- **For one user, without an administrator.** The app goes to `%LOCALAPPDATA%\Programs\<name>` or where the user says, so that `app.updates` can replace it. There is none for all users of a computer.
- It makes an entry in the start menu and one in the installed apps of the settings, which removes it all again. What the app has stored stays.
- `links` open the app. `files` offer it under "Open with", and do not make it the first choice. Windows knows files by how their names end, so this works only for the common media types;
  the command names those that it leaves out.
- Where WebView2 is missing, as on some Windows 10, it gets Microsoft's installer for it from the web.
- A newer installer replaces the app, also while it runs. `/S` installs without a question, and `/D=<directory>`, as the last word, says where.

Windows warns of a program that is not signed. `ALLOY_SIGN` is the command that signs a file, with `%1` for the file and without quotes around it. It signs the program, the installer and what
removes the app, and `alloy release` uses it too:

```bat
set ALLOY_SIGN=signtool sign /a /fd SHA256 /tr http://timestamp.digicert.com /td SHA256 %1
```

Alloy's tests check that the command is asked for each of the three. They have no certificate, so no real signature is tested.

## Updates

For programs that lie in the user's own directories. What a package manager has installed is its to update: there `updates.may()` is false, and `install` refuses.

```sh
alloy key ~/notes.pem                              # once: prints the public key. Keep the file safe, and a copy of it
ALLOY_KEY=~/notes.pem alloy release site           # writes this version into the directory `site`, which any web server can give
```

```eider
let updates = app.updates("https://example.org/notes/", List["<the public key>"])
app.command("update", |_: types.Empty| -> Result[bool, String] {
    match updates.check()? {
        Some(u) => {
            updates.install(u)?
            Ok(true) // it runs from the next start on: alloy.restart()
        }
        None => Ok(false)
    }
})
```

- **Signed, always.** The signature covers the app's id, the version, the platform and the hash of the program. An older version is not taken for a new one.
- **Small.** `alloy release` makes patches from the last five versions in `site`, where that saves more than half. Without a patch that fits, or with a damaged one, the app gets the whole
  program.
- **All programs or none.** What `programs` names is replaced together with the app, and goes back with it. Those that did not change are not loaded again; for the others there are no patches. A version made with Alloy before 0.12.2
  takes only the app from such an update, and its programs when it next asks for updates; until then `beside` gives an error.
- **Undone when it fails.** The new program is asked whether it runs on this system before it is put in place. A new version is accepted when its page has loaded. If that has not
  happened after three starts, the fourth brings the version before back, and the one that failed is not tried again.
- **To some first:** `ALLOY_SHARE=10 alloy release site` offers it to ten of a hundred machines; run it again with 100 later. A machine stays in or out for a version.
- **On macOS** the whole `.app` is replaced, so that its signature stays right: `alloy release` signs it as `alloy package app` does, with `ALLOY_SIGN`. It works for an app that the user may write to, so not for one
  that still runs from the disk image or the downloads. The address has to be `https://`: macOS lets an app use `http://` only for this machine and its network.
- **Channels:** `ALLOY_CHANNEL=beta alloy release site`, and `updates.follow("beta")` in the app.

**If a key is lost or stolen:** an app takes updates that any of its keys has signed. Give it two from the start, and keep the second elsewhere. Sign a version with the second that has a new
key in place of the first. An app with a single key that is lost cannot be updated any more. Whoever has a stolen key and your web server can install what they like.

A server that is under somebody else's control can hide new versions, but not make up one.

## Reports

What goes wrong is written to `reports.log` in the app's state directory (`~/.local/state/<id>`), the last 200 KB of it. **Nothing is sent.**

| Kind | |
|---|---|
| `handler` | A handler trapped: the command, and the file and line |
| `backend` | A command in TypeScript threw something other than `refuse(..)`, or the backend has ended: the error and its stack |
| `page` | An error in the page that nothing caught, with the stack |
| `engine` | The process that shows the page has crashed; Alloy loads the page again |
| `native` | Native code crashed the last time, or a function called itself until the stack was full: the signal, and who called whom |
| `app` | The app did not close in order the last time, and nothing says why: `kill`, or a power cut |

`alloy crash` reads the last one, with the place in your source and how to fix it; `alloy crash --log=reports.log` does it with the file of a user.

`app.on_report(|r: report.Report| -> () { .. })` gets each one too. Ask the user before you send one: it can have names and paths in it.

The addresses in a report of the kind `native` become lines with what `alloy package` and `alloy release` keep in `target/symbols/`: [tools.md](tools.md#crashes).
