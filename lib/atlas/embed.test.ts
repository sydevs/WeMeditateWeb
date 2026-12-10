import { describe, it, expect } from 'vitest'
import { atlasEmbedSrc } from './embed'

describe('atlasEmbedSrc', () => {
  const src = atlasEmbedSrc({ key: 'pk_test' })
  const url = new URL(src)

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

  it('sends no route parameter, so the page address alone says where the visitor is', () => {
    // `atlas` (and its successor `home`) set the embed's home view, the one
    // the bare /map shows. Sending this page's own route made
    // /map/nl/amsterdam the home view, folding the page to /map on load.
    expect([...url.searchParams.keys()].sort()).toEqual(['key', 'routing'])
    expect(url.searchParams.has('atlas')).toBe(false)
    expect(url.searchParams.has('home')).toBe(false)
  })
})
