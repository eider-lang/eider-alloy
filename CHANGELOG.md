# Changelog

## Unreleased

- A prototype for Linux: one window, commands that the page calls with `alloy.invoke`, handlers off
  the UI thread, and an example that is a single file.
- Rendering engines behind one interface (`native/engine.h`). A Linux app carries WebKitGTK 6.0 (GTK 4) and 4.1 (GTK 3) and
  takes the first that is installed.
