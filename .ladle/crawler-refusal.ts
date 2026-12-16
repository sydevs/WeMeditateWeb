import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { Plugin } from 'vite'

/** The files Cloudflare reads from the build output to refuse crawlers and set ACAO. */
export const REFUSAL_FILES = ['robots.txt', '_headers'] as const

// ⚠ Resolved from this file, not from Vite's `root`: Ladle sets that inside its own package,
// so a root-relative path lands in `node_modules`.
const staticDir = join(dirname(fileURLToPath(import.meta.url)), 'static')

/** Reads one refusal file from `.ladle/static/`. */
export function readRefusalFile(fileName: (typeof REFUSAL_FILES)[number]): string {
  return readFileSync(join(staticDir, fileName), 'utf8')
}

/**
 * Adds the crawler refusal to the Ladle build output (#174).
 *
 * Emitting beats repointing Vite's `publicDir` at `.ladle/static`: Vite takes one, and Ladle
 * needs `public/` for the faces `layouts/fonts.css` fetches. It also survives a bare
 * `ladle build`, whose `outDir` differs.
 */
export function crawlerRefusal(): Plugin {
  return {
    name: 'ladle-crawler-refusal',
    apply: 'build',
    generateBundle() {
      for (const fileName of REFUSAL_FILES) {
        this.emitFile({ type: 'asset', fileName, source: readRefusalFile(fileName) })
      }
    },
  }
}
