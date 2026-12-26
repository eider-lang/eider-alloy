# Web frameworks

The page is whatever your tools write: put the directory into the program, and Alloy serves it at `alloy://app/`.

```eider
const WEB: List[u8] = comptime embed_dir("dist")
```

There is no plugin and no setting: the defaults of Vite and of the Angular CLI work. `alloy` is there before the page's first
script; for TypeScript add [js/alloy.d.ts](../js/alloy.d.ts) to your `tsconfig.json`.

## What is tested

`scripts/web.sh` builds the same small app with each, and uses it in a real window, with WebKitGTK 6.0 and 4.1:

| | Version | Built app | Hot reload |
|---|---|---|---|
| Plain HTML and JavaScript, no build | | yes | |
| React | 19.3 | yes | yes |
| Vue | 3.5 | yes | yes |
| Solid | 2.0 (with vite-plugin-solid 3.0.0-next) | yes | yes |
| Svelte | 5.63 | yes | yes |
| Preact | 11.3 | yes | yes |
| Lit | 3.3 | yes | not tested |
| Angular | 22 | yes | not tested |

For each: rendering, state, typing into a field, a command's answer and its error, a component with its own style sheet that loads
when it is needed, an image, and a route of the browser that survives a reload, with localStorage. Linux only so far. Frameworks with a
server (Next, Nuxt, SolidStart, SvelteKit) need their static export, and are not tested yet.

## Addresses

- `/assets/app.js` is that file.
- `/about` is `about`, `about.html` or `about/index.html`.
- Any other address without a file extension is the top `index.html`, for routers in the browser. One with an extension is a 404, so that
  a missing script shows as what it is.

Use absolute addresses for assets, which is what Vite does by default. With `base: './'` they break on routes with several parts.

## Hot reload

```sh
sh scripts/app.sh --dev path/to/app
npx vite & ALLOY_DEV_URL=http://localhost:5173/ target/app
```

The window shows the dev server, with the bridge, and stays on its address. Only a `--dev` build looks at `ALLOY_DEV_URL`: a program made
without it ignores the variable, which the smoke test checks.
