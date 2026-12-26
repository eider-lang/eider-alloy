// One app of apps/ at a time: APP=react vite build. The defaults of Vite, and each framework's own plugin.
import { defineConfig } from 'vite'

const app = process.env.APP
const plugins = {
  react: () => import('@vitejs/plugin-react').then((m) => m.default()),
  vue: () => import('@vitejs/plugin-vue').then((m) => m.default()),
  solid: () => import('vite-plugin-solid').then((m) => m.default()),
  svelte: () => import('@sveltejs/vite-plugin-svelte').then((m) => m.svelte({ configFile: false })),
  preact: () => import('@preact/preset-vite').then((m) => m.default()),
}

export default defineConfig(async () => ({
  root: process.env.APP_ROOT ?? `apps/${app}`,
  plugins: plugins[app] ? [await plugins[app]()] : [],
  cacheDir: `${import.meta.dirname}/node_modules/.vite/${app}`, // several run at a time
  server: { fs: { allow: [import.meta.dirname] } },
  build: { outDir: process.env.OUT, emptyOutDir: true },
}))
