import { describe, it, expect } from 'vitest'
import {
  contentIndexCard,
  lectureChoiceFacets,
  pageTagFacets,
  relatedCards,
  type PageTag,
} from './blocks'

describe('contentIndexCard', () => {
  it('keeps the link its caller supplies, with no play button unless asked for one', () => {
    expect(contentIndexCard({ id: 2, title: 'Guide' }, { href: '/learn/guide' })).toMatchObject({
      href: '/learn/guide',
      playButton: false,
    })
    expect(contentIndexCard({ id: 2, title: 'Guide' }, { href: null })).toBeNull()
  })

  it('drops a document with no title, which would render a link with no words', () => {
    // WCAG 2.1 SC 2.4.4: a link nothing can announce. `Meditations.title` is a virtual upstream
    // fallback that can be null, and `pages.title` is an editor's field.
    const untitled = { id: 5, title: null, label: 'morning-med-5' }

    expect(contentIndexCard(untitled, { href: '/meditations/5' })).toBeNull()
    expect(contentIndexCard({ id: 2, title: '' }, { href: '/x' })).toBeNull()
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

describe('relatedCards for meditations', () => {
  it('maps to grid cards linking to the full meditation route with a play button', () => {
    const cards = relatedCards('meditations', [
      {
        id: 141,
        title: 'Meditation for Vishuddhi',
        durationMinutes: 19,
        thumbnailUrl: 'https://imagedelivery.net/acct/abc/public',
      },
    ])

    expect(cards).toEqual([
      {
        id: 141,
        title: 'Meditation for Vishuddhi',
        href: '/meditations/141',
        thumbnailSrc: 'https://imagedelivery.net/acct/abc/public',
        thumbnailAlt: 'Meditation for Vishuddhi',
        aspectRatio: 'video',
        playButton: true,
        durationMinutes: 19,
      },
    ])
  })

  it('omits a sub-1-minute duration badge (no "0 min")', () => {
    const [card] = relatedCards('meditations', [
      { id: 1, title: 'T', durationMinutes: 0, thumbnailUrl: 'https://x/y/public' },
    ])

    expect(card.durationMinutes).toBeUndefined()
  })
})

describe('relatedCards for lectures', () => {
  it('maps to grid cards linking to the full lecture route', () => {
    const cards = relatedCards('lectures', [
      {
        id: 150,
        title: 'Truth Has to Be Experienced',
        durationMinutes: 16,
        thumbnailUrl: 'https://img.youtube.com/vi/abc/mqdefault.jpg',
      },
    ])

    expect(cards).toEqual([
      {
        id: 150,
        title: 'Truth Has to Be Experienced',
        href: '/lectures/150',
        thumbnailSrc: 'https://img.youtube.com/vi/abc/mqdefault.jpg',
        thumbnailAlt: 'Truth Has to Be Experienced',
        aspectRatio: 'video',
        playButton: true,
        durationMinutes: 16,
      },
    ])
  })

  it('omits the duration badge when the clip length is unknown (0)', () => {
    const [card] = relatedCards('lectures', [
      { id: 2, title: 'L', durationMinutes: 0, thumbnailUrl: 'https://img/y.jpg' },
    ])

    expect(card.durationMinutes).toBeUndefined()
  })
})
