import type { Plugin } from 'vite'

import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'
import svgr from 'vite-plugin-svgr'

import { type DeclaredProps, declaredProps, parseSource } from './prop-table'

// Storybook's own Vite config, named in `main.ts`. Without it Storybook would load the root
// `vite.config.ts`, and with it Vike, which a component library has no pages for.
const rootDir = fileURLToPath(new URL('../', import.meta.url))
const componentsDir = join(rootDir, 'components')

const PROP_CONTROLS = 'virtual:sy-prop-controls'

/**
 * What `prop-controls.ts` needs from each component and the browser cannot ask for: its defaults,
 * and whether it declares `icon` and an optional `onClose`. Read from every `<Name>.tsx` in a
 * folder that holds stories, and keyed by that path, which `prop-controls.ts` rebuilds from a
 * story's `parameters.fileName`.
 */
function propControls(): Plugin {
  const shared = join(componentsDir, 'atoms/props.ts')
  const parse = (file: string) => parseSource(file, readFileSync(file, 'utf8'))

  return {
    name: 'sy-storybook-prop-controls',
    resolveId: (id) => (id === PROP_CONTROLS ? `\0${PROP_CONTROLS}` : undefined),
    load(id) {
      if (id !== `\0${PROP_CONTROLS}`) return

      const table: Record<string, DeclaredProps> = {}
      const sharedSource = parse(shared)

      this.addWatchFile(shared)

      const paths = readdirSync(componentsDir, { recursive: true, encoding: 'utf8' })
      const storied = new Set(
        paths.filter((path) => path.endsWith('.stories.tsx')).map((path) => dirname(path)),
      )

      for (const path of paths) {
        if (!storied.has(dirname(path)) || !/^[A-Z]\w*\.tsx$/.test(basename(path))) continue

        const file = join(componentsDir, path)
        const text = readFileSync(file, 'utf8')
        // A props type may be built from one declared in a file beside the component.
        const beside = [...text.matchAll(/from '\.\/([\w.-]+)'/g)]
          .flatMap(([, name]) => [`${name}.ts`, `${name}.tsx`])
          .map((name) => join(dirname(file), name))
          .filter((sibling) => existsSync(sibling))

        for (const watched of [file, ...beside]) this.addWatchFile(watched)
        table[`./components/${path.replace(/\.tsx$/, '')}`] = declaredProps(
          basename(path, '.tsx'),
          parseSource(file, text),
          sharedSource,
          beside.map(parse),
        )
      }

      return `export default ${JSON.stringify(table)}`
    },
  }
}

export default defineConfig({
  // `svgr()` is here alone: `import.meta.glob('@/assets/icons/*/*.svg', { query: '?react' })` in
  // the Foundations gallery is the only `?react` consumer, and the components draw Lucide's.
  plugins: [tailwindcss(), svgr(), propControls()],
  // Kept apart from `pnpm dev`'s optimizer cache: two servers with different `configHash`es
  // rewriting one `node_modules/.vite` mix react chunks from two passes in the browser.
  cacheDir: 'node_modules/.vite-storybook',
  // `staticDirs` in `main.ts` names what this site serves, `public/` included.
  publicDir: false,
  resolve: {
    // One React. Without this the dev pipeline can bind react-use-audio-player's hooks to a
    // second copy, and the audio stories throw "Invalid hook call".
    dedupe: ['react', 'react-dom'],
    // `@/` is the repo root, as in the app's vite.config.ts.
    alias: [{ find: /^@\//, replacement: rootDir }],
  },
  optimizeDeps: {
    // Pre-bundled against the deduped React, so the hooks share the renderer's dispatcher.
    include: ['react-use-audio-player', 'howler'],
  },
})
