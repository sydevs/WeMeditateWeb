import { describe, it, expect } from 'vitest'
import { contentIndexCard, lectureChoiceFacets, pageTagFacets, type PageTag } from './blocks'
import { documentHref } from '@/lib/urls/document-routes'

describe('contentIndexCard', () => {
  /** A card as `resolveList` builds one: the collection decides the link. */
  const cardFor = (
    doc: Parameters<typeof contentIndexCard>[0] & Record<string, unknown>,
    collection: 'pages' | 'meditations' | 'lectures',
    card: { playButton?: boolean; tags?: { id: string; label: string }[] } = {},
  ) => contentIndexCard(doc, { href: documentHref(collection, doc), ...card })

  it('routes pages by their nested path and meditations by id', () => {
    expect(
      cardFor({ id: 2, slug: 'guide', path: 'learn/guide', title: 'Guide' }, 'pages'),
    ).toMatchObject({ href: '/learn/guide', playButton: false })

    expect(cardFor({ id: 5, title: 'Med' }, 'meditations', { playButton: true })).toMatchObject({
      href: '/meditations/5',
      playButton: true,
    })
  })

  it('drops a document with no title, which would render a link with no words', () => {
    // WCAG 2.1 SC 2.4.4: a link nothing can announce. `Meditations.title` is a virtual upstream
    // fallback that can be null, and `pages.title` is an editor's field.
    expect(cardFor({ id: 5, title: null, label: 'morning-med-5' }, 'meditations')).toBeNull()
    expect(cardFor({ id: 2, slug: 'x', path: 'x', title: '' }, 'pages')).toBeNull()
  })

  it('routes lectures by id (/lectures/:id)', () => {
    expect(cardFor({ id: 7, title: 'Lecture' }, 'lectures')).toMatchObject({
      href: '/lectures/7',
      playButton: false,
    })
  })

  it('draws the image its caller supplies, falling back to the title for its words', () => {
    const doc = { id: 7, title: 'Lecture' }

    expect(
      contentIndexCard(doc, {
        href: '/lectures/7',
        image: {
          url: 'https://imagedelivery.net/acct/img/',
          alt: 'Alt text',
          aspectRatio: 'video',
        },
      }),
    ).toMatchObject({
      thumbnailSrc: 'https://imagedelivery.net/acct/img/',
      thumbnailAlt: 'Alt text',
      aspectRatio: 'video',
    })
    expect(
      contentIndexCard(doc, { href: '/lectures/7', image: { url: 'https://img.example/mq.jpg' } }),
    ).toMatchObject({ thumbnailSrc: 'https://img.example/mq.jpg', thumbnailAlt: 'Lecture' })
    expect(contentIndexCard(doc, { href: '/lectures/7', image: null })?.thumbnailSrc).toBe('')
  })

  it('carries the facets and play button its caller supplies, and omits absent tags', () => {
    const doc = { id: 2, slug: 'guide', path: 'guide', title: 'Guide' }

    expect(
      contentIndexCard(doc, { href: '/guide', tags: [{ id: 'wisdom', label: 'Wisdom' }] })?.tags,
    ).toEqual([{ id: 'wisdom', label: 'Wisdom' }])
    expect(contentIndexCard(doc, { href: '/guide' })?.tags).toBeUndefined()
  })
})

describe('pageTagFacets', () => {
  /** One SahajCloud added after `pnpm types:cms` last ran. */
  const unknownTag = 'bogus' as PageTag

  it('labels each known page tag from SahajCloud, omitting a tag this build has no key for', () => {
    expect(pageTagFacets(['wisdom', 'technique', unknownTag], { wisdom: 'Sagesse' })).toEqual([
      { id: 'wisdom', label: 'Sagesse' },
      // A label the caller did not supply shows the identifier, not an empty pill.
      { id: 'technique', label: 'technique' },
    ])
  })

  it('omits the field entirely when the page carries no tag', () => {
    expect(pageTagFacets(undefined)).toBeUndefined()
    expect(pageTagFacets([unknownTag])).toBeUndefined()
  })
})

describe('lectureChoiceFacets', () => {
  it('keeps a choice with a title, and drops one without', () => {
    expect(
      lectureChoiceFacets({
        userChoices: [
          { id: 3, title: 'Calm' },
          { id: 99, title: null },
          { id: 4, title: '' },
        ],
      }),
    ).toEqual([{ id: '3', label: 'Calm' }])
  })

  it('omits the field entirely when no choice has a title', () => {
    expect(lectureChoiceFacets({ userChoices: [] })).toBeUndefined()
    expect(lectureChoiceFacets({ userChoices: [{ id: 99, title: null }] })).toBeUndefined()
  })
})
