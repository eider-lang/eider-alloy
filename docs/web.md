# Web frameworks

## Starting an app

```sh
alloy new react notes       # or html, vue, solid, svelte, preact, lit
alloy dev notes             # with hot reload
alloy run notes
```

`html` is plain files without a build step or Node. The others are Vite and TypeScript with one command and its page. For Angular use
its own `ng new`, and `embed_dir` of what `ng build` writes.

With `--typescript` the app's commands are in TypeScript too: [typescript.md](typescript.md).

## How it fits

The page is whatever your tools write: put the directory into the program, and Alloy serves it at `alloy://app/`.

```eider
const WEB: List[u8] = comptime embed_dir("dist")
```

There is no plugin and no setting: the defaults of Vite and of the Angular CLI work. `alloy` is there before the page's first
script; for TypeScript, make a directory `src/alloy` with [js/alloy.d.ts](../js/alloy.d.ts), and the build writes the types of your commands
beside it, before it runs `npm run build`. The templates have it. [commands.md](commands.md) is about the commands themselves.

## What is tested

Each has a template but Angular, and `scripts/templates.sh` makes an app of each template, checks its types, builds it and uses it in a real window: it
renders, a field is typed into, a command's answer and its error show, and a component uses a stream and events until it goes away.

| | Version |
|---|---|
| Plain HTML and JavaScript, no build | |
| React | 19.3 |
| Vue | 3.5 |
| Solid | 2.0 (with vite-plugin-solid 3.0.0-next) |
| Svelte | 5.63 |
| Preact | 11.3 |
| Lit | 3.3 |
| Angular | 22 |

What the tools write is tested by `scripts/web.sh`, with one app for Vite (React, with WebKitGTK 6.0 and 4.1) and one for Angular: a component with its own style
sheet that loads when it is needed, an image, and a route of the browser that survives a reload. Hot reload is Vite's, and is tested with
React. On Linux and Windows; macOS runs `alloy test` with plain HTML.

Solid 2 has no released Vite plugin yet: 3.0.0-next is the only one that supports it.

### Frameworks with a server

There is no server in an app, so these need their static export: every page rendered in the build. `scripts/web.sh` tests that the
same way, plus a second page:

| | Version | Export | Directory |
|---|---|---|---|
| Next | 16.5 | `output: 'export'`, `next build` | `out` |
| Nuxt | 4.7 | `nuxt generate` | `.output/public` |
| SvelteKit | 3.7 | `@sveltejs/adapter-static`, `prerender = true` | `build` |
| SolidStart | 2.2 (Solid 1.9: it does not support Solid 2 yet) | Nitro's `static` preset | `.output/public` |
| Astro | 7.5, with a React island | `astro build` | `dist` |

Their apps are in [tests/web/sites](../tests/web/sites). What runs on the server for each request (API routes, server functions, server
actions) does not exist in an app: make it a command.

## Commands, streams and events in a component

[js/helpers](../js/helpers) has a small file for each framework; an app from `alloy new` has its own in `src/alloy/`. They take the names in
your Eider code, which an editor completes, and know the types: a name that is none, a wrong argument or a field that an answer does not
have stops the build.

```tsx
import { useCommand, useEvent, useLatest, useStream } from './alloy/react'

const greet = useCommand('greet')      // greet.run('Ada'), greet.data, greet.error, greet.pending
const found = useStream('search')      // found.run('milk'), found.items, found.error, found.pending, found.stop()
const changed = useLatest('changed')   // the value of the latest event, undefined before the first
useEvent('changed', (note) => { .. })  // each of them
```

| | Command | Stream | Latest event | Each event |
|---|---|---|---|---|
| React, Preact | `useCommand` | `useStream` | `useLatest` | `useEvent` |
| Vue | `useCommand` | `useStream` | `useLatest`, a ref | `useEvent` |
| Solid | `createCommand` | `createStream` | `createLatest`, a signal | `onEvent` |
| Svelte | `command` | `stream` | `latest`, in `.current` | `onEvent` |
| Lit | `new Command(this, ..)` | `new Stream(this, ..)` | `new Latest(this, ..)`, in `.value` | `new Listener(this, ..)` |

- `run` never rejects. When calls overlap only the latest counts, and a stream that runs again starts anew.
- `error` is an [`AlloyError`](commands.md#when-a-call-fails); `error.data` has the type that the handler refuses with.
- A stream ends, and events are no longer heard, when the component goes away.
- `items` keeps all that has come. For a stream without an end, or one whose values you do not keep, use `alloy.stream`.
- `onClick={list.run}` works for a command without an argument: the click is not sent.
- `useCommand` and its likes also take a function that returns a promise: `useCommand((id: number) => alloy.binary('thumbnail', ..))`.

An app made before 0.11.8 has the older file: take the new one and `command.ts` from [js/helpers](../js/helpers). What it did still works.

## What a page may do

Every file is sent with a Content-Security-Policy. Without any setting, a page runs only the app's own scripts and reaches only the app's
own files; styles may be inline, and images, media and fonts may be `data:`. A script that gets into the page as text does not run.
Inline scripts and `onclick`-like attributes that stand in your HTML files keep working, because Alloy names each by its hash. `eval` does not.

What the page needs from outside, the app allows in Eider:

```eider
app.allow("connect-src", "https://api.example.com")
app.allow("img-src", "https:")
```

A dev server sends its own headers, so none of this applies during hot reload: try the built app before a release. `ALLOY_CONSOLE=1`
prints what was refused.

## Addresses

- `/pictures/..` can be the app's own, from memory or the disk: `app.provide`, in [security.md](security.md#files-that-a-page-names).
- `/assets/app.js` is that file.
- `/about` is `about`, `about.html` or `about/index.html`.
- Any other address without a file extension is the top `index.html`, for routers in the browser. One with an extension is a 404, so that
  a missing script shows as what it is.

Use absolute addresses for assets, which is what Vite does by default. With `base: './'` they break on routes with several parts.

## Hot reload

```sh
alloy dev path/to/app
```

That runs `npm run dev` and a `--dev` build, and ends both with the window (docs/tools.md). For another command or address than
`http://localhost:5173/`, alloy.toml has `dev` and `dev_url`. The window shows the dev server, with the bridge, and stays on its address. Only a `--dev` build looks at `ALLOY_DEV_URL`: a program made
without it ignores the variable, which the smoke test checks.
