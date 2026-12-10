/**
 * Unit coverage for the smoke helpers that parse a preview response.
 *
 * This file is deliberately not a `*.smoke.test.ts`: it touches no network
 * and runs in the normal `pnpm test:run` lane, so a helper that stops
 * detecting error pages fails before CI reaches a deployed preview.
 */
import { describe, it, expect } from 'vitest'
import { ErrorType } from '@/lib/errors/error-type'
import {
  ERROR_MARKERS,
  expectBarePage,
  jsonLdTypes,
  linkAttrs,
  metaContent,
  renderedHtml,
} from './preview'

/** A healthy page: real content, plus the translations payload Vike embeds. */
const payloadPage = `<!DOCTYPE html><html><head><title>Home Page</title></head><body>
<h1>Meditate for Better Mental Health</h1>
<script id="vike_pageContext" type="application/json">{"translations":{"errors":{"general":{"server_title":"Something Went Wrong"}}}}</script>
</body></html>`

describe('renderedHtml', () => {
  it('drops the embedded pageContext payload', () => {
    const rendered = renderedHtml(payloadPage)

    expect(rendered, 'payload text is not rendered text').not.toContain('Something Went Wrong')
    expect(rendered, 'real page content survives').toContain('Meditate for Better Mental Health')
  })

  it('keeps a marker the document actually renders', () => {
    const errorPage = `<html><body><div ${ERROR_MARKERS[1]}>Nope</div><script>var x = 1</script></body></html>`

    expect(renderedHtml(errorPage)).toContain(ERROR_MARKERS[1])
  })

  it('drops every script, not only the first', () => {
    const two = '<script>a</script><p>keep</p><script type="module">b</script>'

    expect(renderedHtml(two)).toBe('<p>keep</p>')
  })
})

describe('ERROR_MARKERS', () => {
  it('covers every error category', () => {
    // A short list would make a "no error page" assertion pass on a preview
    // rendering the category it left out.
    expect(ERROR_MARKERS.length).toBe(Object.values(ErrorType).length)
  })

  it('is the attribute ErrorFallback renders, not copy', () => {
    // ErrorFallback.test.tsx holds the other half: that the component really
    // renders this attribute.
    for (const marker of ERROR_MARKERS) {
      expect(marker).toMatch(/^data-error="[A-Z]+"$/)
    }
  })
})

describe('linkAttrs', () => {
  // The two spellings this repo has served: the React head wrote `href`
  // first and closed the tag, Unhead writes `rel` first and leaves it bare.
  const head = `<head>
<link href="https://x.test/a" rel="canonical"/>
<link rel="alternate" hreflang="x-default" href="https://x.test/a">
<link rel="alternate" type="application/json+oembed" href="https://x.test/oembed">
<link rel="stylesheet" href="/a.css">
</head>`

  it('reads a tag whichever order its attributes come in', () => {
    expect(linkAttrs(head, 'canonical').map((link) => link.href)).toEqual(['https://x.test/a'])
  })

  it('keeps every attribute, so a cluster member is identifiable', () => {
    const cluster = linkAttrs(head, 'alternate').filter((link) => link.hreflang)

    expect(cluster).toEqual([{ rel: 'alternate', hreflang: 'x-default', href: 'https://x.test/a' }])
  })

  it('answers nothing for a rel the page does not carry', () => {
    // `not.toContain` passes on an empty list, so a spec asserting an absence
    // needs this to be the real answer rather than a parse failure.
    expect(linkAttrs(head, 'preconnect')).toEqual([])
  })
})

describe('the head readers', () => {
  const head = `<head>
<meta property="og:type" content="article">
<meta name="twitter:card" content="player">
<script type="application/ld+json" data-hid="schema-org-graph">{"@graph":[{"@type":"WebPage"}]}</script>
</head>`

  it('reads a meta on property or name alike', () => {
    expect(metaContent(head, 'og:type')).toEqual(['article'])
    expect(metaContent(head, 'twitter:card')).toEqual(['player'])
  })

  it('reads a JSON-LD block whatever attributes its opening tag carries', () => {
    expect(jsonLdTypes(head)).toEqual(['WebPage'])
  })
})

describe('expectBarePage', () => {
  const bare = (body: string) => ({
    status: 200,
    finalUrl: 'https://preview.example/',
    location: null,
    contentType: 'text/html',
    headers: new Headers(),
    html: `<html><head><title>T</title></head><body>${body}</body></html>`,
  })
  const menu = '<nav aria-label="Main menu"><a href="/">Home</a></nav>'
  const languages = '<a href="/fr" hrefLang="fr" lang="fr">Français</a>'

  it('passes a page with one heading, a menu and a language link', () => {
    expect(() => expectBarePage(bare(`${menu}<h1>Title</h1>${languages}`), '/')).not.toThrow()
  })

  it.each([
    ['no heading', `${menu}${languages}`],
    ['a second heading', `${menu}<h1>Title</h1><h1>Splash</h1>${languages}`],
    ['no menu', `<h1>Title</h1>${languages}`],
    ['no language link', `${menu}<h1>Title</h1>`],
  ])('fails a page with %s', (_name, body) => {
    expect(() => expectBarePage(bare(body), '/')).toThrow()
  })

  it('does not count a heading inside the embedded payload', () => {
    const payload = '<script type="application/json">{"html":"<h1>x</h1>"}</script>'

    expect(() =>
      expectBarePage(bare(`${menu}<h1>Title</h1>${languages}${payload}`), '/'),
    ).not.toThrow()
  })
})
