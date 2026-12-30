/**
 * The Storybook build must carry a crawler refusal that reaches every URL.
 *
 * `design.wemeditate.com` was fully indexable (#174), and no test lane can see that: the
 * refusal is a header and a `robots.txt`, which only a deployment serves. Storybook copies
 * neither on its own — both reach `build/` only because `staticDirs` names their folder — so
 * a renamed file or a dropped entry fails here rather than in a deploy nobody rechecks.
 * `tests/smoke/storybook/` asserts the same two facts over HTTP.
 */
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, it, expect } from 'vitest'
import { repoRoot } from './_source-scan'
import config from '@/.storybook/main'

const REFUSAL_FILES = ['robots.txt', '_headers'] as const

const readRefusalFile = (name: (typeof REFUSAL_FILES)[number]) =>
  readFileSync(join(repoRoot, '.storybook/static', name), 'utf8')

/** `_headers` without its comments — the only notion of a line this file uses. */
function contentLines(file: string): string[] {
  return file.split('\n').filter((line) => !line.startsWith('#'))
}

/** The headers `_headers` sends for one URL pattern, in any order. */
function headersFor(file: string, pattern: string): string[] {
  const lines = contentLines(file)
  const headers: string[] = []

  // Cloudflare reads an indented line as a header of the pattern above it — true of Pages and
  // of Workers static assets alike — so collect until the next unindented line rather than
  // assuming a position.
  for (const line of lines.slice(lines.findIndex((l) => l.trim() === pattern) + 1)) {
    if (line.trim() === '') continue
    if (!/^\s/.test(line)) break

    headers.push(line.trim())
  }

  return headers
}

describe('the Storybook crawler refusal', () => {
  it('copies the refusal folder to the output root', () => {
    expect(config.staticDirs).toContain('./static')

    for (const name of REFUSAL_FILES) {
      expect(readRefusalFile(name), `${name} must not be empty`).toBeTruthy()
    }
  })

  it('keeps the refusal out of public/, which the app ships too', () => {
    // `staticDirs` copies `public/` as well, for the fonts, and the app's build copies it whole:
    // a `Disallow: /` there would answer on wemeditate.com.
    expect(config.staticDirs).toContain('../public')

    for (const name of REFUSAL_FILES) {
      expect(existsSync(join(repoRoot, 'public', name)), `public/${name}`).toBe(false)
    }
  })

  it('refuses every crawler in robots.txt, and keeps the preview scrapers allowed', () => {
    const robots = readRefusalFile('robots.txt')

    // Anchoring is what makes a substring an assertion here: it stops a `#` comment satisfying
    // the match, and the blank line stops an `Allow: /` being appended under `*`, which Google
    // reads as the winner. That inversion is one deliberate step from the runbook in `robots.txt`.
    expect(robots).toMatch(/^User-agent: \*\nDisallow: \/\n\n/m)
    // Consecutive `User-agent` lines share a group, so one `Allow: /` closes the whole list.
    expect(robots).toMatch(/^User-agent: Twitterbot\n(?:User-agent: [\w-]+\n)*Allow: \/$/m)
  })

  it('sends noindex and ACAO on every URL in _headers', () => {
    const headers = readRefusalFile('_headers')
    const wildcard = headersFor(headers, '/*')

    expect(wildcard).toContain('X-Robots-Tag: noindex')
    expect(wildcard).toContain('Access-Control-Allow-Origin: *')

    // The one-rule invariant `_headers` states: a second matching rule would comma-join into
    // `*, *`. Counted over the whole file, since `headersFor` cannot see another pattern's
    // rule — and over content lines, so spelling the header out in a comment cannot trip it.
    const declared = contentLines(headers).filter((line) =>
      line.trim().startsWith('Access-Control-Allow-Origin:'),
    )

    expect(declared).toHaveLength(1)
  })
})
