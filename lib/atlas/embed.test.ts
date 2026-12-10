import { describe, it, expect } from 'vitest'
import { atlasEmbedSrc } from './embed'

describe('atlasEmbedSrc', () => {
  const url = new URL(atlasEmbedSrc({ key: 'pk_test' }))

  it('loads the published loader, not the widget bundle', () => {
    // `embed.js` exists, but it is what the loader fetches. Installing it
    // is the documented way to get a 404.
    expect(url.origin + url.pathname).toBe('https://sahajatlas.com/auto.js')
  })

  it('carries the key', () => {
    expect(url.searchParams.get('key')).toBe('pk_test')
  })

  it('asks for path routing, the only mode consistent with these URLs', () => {
    // Under the default `query` mode, the widget finds no `?atlas=` on
    // /map/nl/amsterdam. It opens the atlas root, replacing the content
    // just server-rendered. Head and body would then describe different places.
    expect(url.searchParams.get('routing')).toBe('path')
  })

  it('sends only the key and path routing, never `atlas` or `home`', () => {
    // Both set the embed's home view, the one the bare /map shows, so this
    // page's own route there would fold every deep link back to /map on load.
    expect([...url.searchParams.keys()].sort()).toEqual(['key', 'routing'])
  })
})
