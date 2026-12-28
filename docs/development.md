# Developing Alloy

```sh
sh scripts/test.sh     # check every module, run tests/*.ei
sh scripts/templates.sh     # each template, so each framework, from `alloy new` to a real window; needs Node
sh scripts/web.sh      # what Vite, Angular and the static exports write, and hot reload; needs Node
sh scripts/tools.sh    # the alloy command
sh scripts/smoke.sh    # tests/smoke in a real window on a virtual display (Xvfb, dbus-run-session)
sh scripts/system.sh   # tests/system: the services of the desktop, against stand-ins and GNOME's keyring
sh scripts/storage.sh  # what apps store, and that it survives a kill
sh scripts/desktop.sh  # the same on a real desktop: a virtual machine with GNOME's window manager (hm)
```

A change is tested by adding to the test that already goes there. A new test is only for what none of them reaches, and one that another covers goes.

[architecture.md](architecture.md) says how the parts fit and why.

`VERSION` and `eider.toml` hold the version. Before 1.0 its MAJOR.MINOR is that of the Eider toolchain it goes with.
