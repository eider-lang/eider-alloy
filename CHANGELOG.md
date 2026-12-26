# Changelog

## Unreleased

- A prototype for Linux: one window, commands that the page calls with `alloy.invoke`, handlers off
  the UI thread, and an example that is a single file.
- The app's web directory at `alloy://app/`, with content types and routes of the browser; `alloy.app` takes the directory
  instead of one page. Tested with seven frameworks and plain HTML (`scripts/web.sh`, docs/web.md).
- Development builds (`scripts/app.sh --dev`) that show a dev server, with hot reload.
- Types for TypeScript: `js/alloy.d.ts`.
- Rendering engines behind one interface (`native/engine.h`). A Linux app carries WebKitGTK 6.0 (GTK 4) and 4.1 (GTK 3) and
  takes the first that is installed.
