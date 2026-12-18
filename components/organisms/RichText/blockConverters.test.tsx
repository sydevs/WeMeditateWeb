import { describe, it, expect } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import type { ReactElement } from 'react'
import { Music } from 'lucide-react'
import { blockConverters } from './blockConverters'
import { RichText } from './RichText'
import { tocAnchorIds } from './lexical-helpers'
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

type TocConverter = (args: { node: { fields: Record<string, unknown> } }) => ReactElement | null

const tableOfContents = blockConverters['table-of-contents'] as unknown as TocConverter

describe('table-of-contents block converter', () => {
  it('links each entry to its own heading by the stored occurrence', () => {
    const html = renderToStaticMarkup(
      tableOfContents({
        node: {
          fields: {
            title: 'In this article',
            headings: [
              { slug: 'step', text: 'Step', level: 2, occurrence: 0 },
              { slug: 'step', text: 'Step', level: 2, occurrence: 1 },
              { slug: 'step-2', text: 'Step 2', level: 2, occurrence: 0 },
            ],
          },
        },
      }),
    )

    expect(html).toContain('href="#step"')
    expect(html).toContain('href="#step--2"')
    expect(html).toContain('href="#step-2"')
    expect(html).toContain('In this article')
  })

  it('honours a stored occurrence over entry order', () => {
    const html = renderToStaticMarkup(
      tableOfContents({
        node: {
          fields: { headings: [{ slug: 'benefits', text: 'Benefits', level: 2, occurrence: 1 }] },
        },
      }),
    )

    expect(html).toContain('href="#benefits--2"')
  })

  it('mixes an entry with an occurrence and one without', () => {
    const html = renderToStaticMarkup(
      tableOfContents({
        node: {
          fields: {
            headings: [
              { slug: 'benefits', text: 'Benefits', level: 2, occurrence: 1 },
              { slug: 'benefits', text: 'Benefits', level: 2 },
            ],
          },
        },
      }),
    )

    // The unnumbered entry is first in order, so it takes occurrence 0.
    expect(html).toContain('href="#benefits--2"')
    expect(html).toContain('href="#benefits"')
  })

  it('links an entry stored without an occurrence by order of appearance', () => {
    const html = renderToStaticMarkup(
      tableOfContents({
        node: {
          fields: {
            headings: [
              { slug: 'a', text: 'Benefits', level: 2 },
              { slug: 'b', text: 'Practice', level: 2 },
              { slug: 'a', text: 'Benefits', level: 2 },
            ],
          },
        },
      }),
    )

    expect(html).toContain('href="#benefits"')
    expect(html).toContain('href="#benefits--2"')
    expect(html).toContain('href="#practice"')
  })

  it('renders nothing for no headings, and skips an entry with no anchor', () => {
    expect(renderToStaticMarkup(tableOfContents({ node: { fields: {} } }))).toBe('')
    expect(
      renderToStaticMarkup(
        tableOfContents({
          node: { fields: { headings: [{ slug: '', text: '  ', level: 2 }] } },
        }),
      ),
    ).toBe('')
  })
})

describe('line breaks in a heading', () => {
  it('slugify to the same anchor as the stored entry text', () => {
    // SahajCloud stores `getTextContent()`, where a line break is "\n".
    const [stored] = tocAnchorIds([{ text: 'Step one\nPart A' }])
    const html = renderToStaticMarkup(
      <RichText
        content={{
          root: {
            type: 'root',
            direction: 'ltr',
            format: '',
            indent: 0,
            version: 1,
            children: [
              {
                type: 'heading',
                tag: 'h2',
                version: 1,
                children: [
                  { type: 'text', text: 'Step one', version: 1 },
                  { type: 'linebreak', version: 1 },
                  { type: 'text', text: 'Part A', version: 1 },
                ],
              },
            ],
          },
        }}
      />,
    )

    expect(stored).toBe('step-one-part-a')
    expect(html).toContain(`id="${stored}"`)
  })
})
