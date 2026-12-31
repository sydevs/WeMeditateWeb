import { cloudflare } from '@cloudflare/vite-plugin'
import tailwindcss from '@tailwindcss/vite'
import { sentryVitePlugin } from '@sentry/vite-plugin'
import react from '@vitejs/plugin-react'
import vike from 'vike/plugin'
import { defineConfig } from 'vite'
import svgr from 'vite-plugin-svgr'
import { fileURLToPath } from 'node:url'

export default defineConfig(({ command }) => ({
  plugins: [
    // ⚠ `viteEnvironment` must name vike's own SSR environment. Left out, the entry Worker's
    // environment is named after `wrangler.toml`'s `name` instead and nothing builds into `ssr`.
    cloudflare({ viteEnvironment: { name: 'ssr' } }),
    vike(),
    react(),
    // `import Close from '@/assets/icons/ui/close.svg?react'` is an icon component.
    svgr(),
    // The Sentry plugin has nothing to stamp outside a production build. Skip it in the
    // dev server (`command === 'serve'`). This avoids one Sentry init per
    // Vite environment and a slower cold start (see the workerd-Node RPC warning).
    ...(command === 'build' ? [sentryVitePlugin()] : []),
    tailwindcss(),
  ],
  // `@/` is the repo root, as `paths` in tsconfig.json says. A regex, so `@sentry/…` never matches.
  resolve: {
    alias: [{ find: /^@\//, replacement: fileURLToPath(new URL('./', import.meta.url)) }],
  },
  build: {
    target: 'es2022',
    sourcemap: true,
  },
  // Expose PUBLIC__-prefixed environment variables to the browser build.
  envPrefix: 'PUBLIC__',
}))
