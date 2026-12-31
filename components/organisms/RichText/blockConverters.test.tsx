import { describe, it, expect } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import type { ReactElement } from 'react'
import { Music } from 'lucide-react'
import { blockConverters } from './blockConverters'
import { MusicLibrary, type MusicFilter } from '@/components/organisms/MusicLibrary'
import type { Track } from '@/lib/media/audio'

// The content-index converter reads `node.fields`; narrow to the callable shape.
type CIConverter = (args: { node: { fields: Record<string, unknown> } }) => ReactElement | null

const contentIndex = blockConverters['content-index'] as unknown as CIConverter

function convertCI(fields: Record<string, unknown>) {
  return contentIndex({ node: { fields: { blockType: 'content-index', ...fields } } })
}

const CARD = {
  id: 1,
  title: 'What Is Meditation?',
  href: '/what-is-meditation',
  thumbnailSrc: 'https://picsum.photos/seed/x/600/400',
}

describe('content-index block converter — dispatch', () => {
  it('pages → a plain list of links, with no filter and no thumbnail', () => {
    const html = renderToStaticMarkup(
      convertCI({
        type: 'pages',
        resolvedItems: [{ ...CARD, tags: [{ id: 'wisdom', label: 'Wisdom' }] }],
      }),
    )

    expect(html).toMatch(
      /^<ul role="list"><li><a [^>]*href="\/what-is-meditation"[^>]*>What Is Meditation\?<\/a><\/li><\/ul>$/,
    )
    expect(html).not.toContain('Wisdom')
    expect(html).not.toContain('<img')
  })

  it('lectures → links to /lectures/:id', () => {
    const html = renderToStaticMarkup(
      convertCI({
        type: 'lectures',
        resolvedItems: [{ ...CARD, id: 7, title: 'A Lecture', href: '/lectures/7' }],
      }),
    )

    expect(html).toContain('href="/lectures/7"')
    expect(html).toContain('A Lecture')
  })

  it('meditations → links to /meditations/:id', () => {
    const html = renderToStaticMarkup(
      convertCI({
        type: 'meditations',
        resolvedItems: [
          {
            ...CARD,
            id: 5,
            title: 'Feel Calm',
            href: '/meditations/5',
            playButton: true,
            tags: [{ id: '25', label: '5 min' }],
          },
        ],
      }),
    )

    expect(html).toContain('href="/meditations/5"')
    expect(html).toContain('Feel Calm')
  })

  it('user-choices → one link per mood, at the meditation for the resolved slot', () => {
    const html = renderToStaticMarkup(
      convertCI({
        type: 'user-choices',
        resolvedSlot: 'evening',
        resolvedChoices: [
          {
            id: '4',
            title: 'Calm',
            color: '#0f766e',
            iconUrl: 'https://assets.sydevelopers.com/calm.svg',
            slots: { morning: '/meditations/105', evening: '/meditations/107' },
          },
        ],
      }),
    )

    expect(html).toMatch(
      /^<ul role="list"><li><a [^>]*href="\/meditations\/107"[^>]*>Calm<\/a><\/li><\/ul>$/,
    )
    // The bare render draws no icon and no colour; both are there for the redesign.
    expect(html).not.toContain('calm.svg')
    expect(html).not.toContain('#0f766e')
  })

  it('user-choices → the earliest slot when there was no zone to resolve one', () => {
    const html = renderToStaticMarkup(
      convertCI({
        type: 'user-choices',
        resolvedSlot: null,
        resolvedChoices: [
          {
            id: '4',
            title: 'Calm',
            color: null,
            iconUrl: null,
            slots: { afternoon: '/meditations/106', evening: '/meditations/107' },
          },
        ],
      }),
    )

    expect(html).toContain('href="/meditations/106"')
  })

  it('user-choices → the earliest slot for a mood the resolved hour has no meditation in', () => {
    const html = renderToStaticMarkup(
      convertCI({
        type: 'user-choices',
        resolvedSlot: 'morning',
        resolvedChoices: [
          {
            id: '4',
            title: 'Calm',
            color: null,
            iconUrl: null,
            slots: { evening: '/meditations/107' },
          },
        ],
      }),
    )

    // It falls back rather than dropping a mood the visitor can still open.
    expect(html).toContain('href="/meditations/107"')
  })

  it('songs → MusicLibrary with tracks + music-tag filters', () => {
    const el = convertCI({
      type: 'songs',
      resolvedTracks: [
        {
          url: 'https://cdn/a.mp3',
          title: 'Raga',
          credit: 'X',
          creditURL: '',
          thumbnailURL: '',
          duration: 0,
          // The label is the SongTag's SahajCloud `title`, localized, not the
          // slug title-cased.
          tags: [{ id: 'vocals', label: 'Vocals' }],
        },
      ],
    })

    // Inspect the element rather than rendering the whole MusicLibrary and
    // AudioPlayer subtree. This test only asserts the dispatch and filter derivation.
    const library = el as ReactElement<{ tracks: Track[]; filters: MusicFilter[] }>

    expect(library.type).toBe(MusicLibrary)
    expect(library.props.tracks).toHaveLength(1)
    expect(library.props.filters.map((f) => ({ id: f.id, label: f.label }))).toEqual([
      { id: 'vocals', label: 'Vocals' },
    ])
    expect(library.props.filters[0].icon).toBe(Music)
  })

  it('renders nothing for empty / unresolved lists', () => {
    expect(convertCI({ type: 'pages', resolvedItems: [] })).toBeNull()
    expect(convertCI({ type: 'songs', resolvedTracks: [] })).toBeNull()
    expect(convertCI({ type: 'pages' })).toBeNull()
    expect(convertCI({ type: 'user-choices', resolvedChoices: [] })).toBeNull()
    expect(convertCI({ type: 'user-choices' })).toBeNull()
  })

  it('renders nothing for a mood with no slot, rather than words that go nowhere', () => {
    expect(
      convertCI({
        type: 'user-choices',
        resolvedChoices: [{ id: '4', title: 'Calm', color: null, iconUrl: null, slots: {} }],
      }),
    ).toBeNull()
  })
})

describe('block coverage', () => {
  // The design was removed ahead of a redesign (#404). Only the block whose
  // data the server resolves and the table of contents (whose anchors must
  // match the heading ids, #266) keep a converter; the redesign adds the rest
  // here as it draws each one.
  it('draws only the server-resolved block and the table of contents', () => {
    expect(Object.keys(blockConverters)).toEqual(['content-index', 'table-of-contents'])
  })
})

const tableOfContents = blockConverters['table-of-contents'] as unknown as CIConverter

function convertToc(fields: Record<string, unknown>) {
  return renderToStaticMarkup(tableOfContents({ node: { fields } }))
}

describe('table-of-contents block converter', () => {
  it('draws a titled list of links to the headings', () => {
    const html = convertToc({
      title: 'In this article',
      headings: [
        { slug: 'step', text: 'Step', level: 2, occurrence: 0 },
        { slug: 'step', text: 'Step', level: 2, occurrence: 1 },
        { slug: 'step-2', text: 'Step 2', level: 2, occurrence: 0 },
      ],
    })

    expect(html).toContain('In this article')
    expect(html).toContain('href="#step"')
    expect(html).toContain('href="#step--2"')
    expect(html).toContain('href="#step-2"')
  })

  it('draws nothing for no headings, or for headings with no anchor', () => {
    expect(convertToc({})).toBe('')
    expect(convertToc({ headings: [{ slug: '', text: '  ', level: 2 }] })).toBe('')
  })
})
