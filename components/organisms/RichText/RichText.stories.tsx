import type { Meta, StoryObj } from '@storybook/react-vite'
import type { EmbeddedForm } from '@/types/sahajcloud'

import { RichText } from '@/components/organisms/RichText'
import { sampleTracks } from '@/components/storybook'

// Node builders, in the serialized shape the PayloadCMS editor saves.

const FORMAT = { bold: 1, italic: 2 } as const

const text = (value: string, format = 0) => ({
  type: 'text',
  text: value,
  format,
  detail: 0,
  mode: 'normal',
  style: '',
  version: 1,
})

const paragraph = (children: unknown[]) => ({
  type: 'paragraph',
  children,
  direction: 'ltr',
  format: '',
  indent: 0,
  version: 1,
})

const heading = (tag: 'h2' | 'h3', value: string) => ({
  type: 'heading',
  tag,
  children: [text(value)],
  direction: 'ltr',
  format: '',
  indent: 0,
  version: 1,
})

const listItem = (value: string, ordinal: number) => ({
  type: 'listitem',
  value: ordinal,
  checked: undefined,
  children: [text(value)],
  direction: 'ltr',
  format: '',
  indent: 0,
  version: 1,
})

const list = (listType: 'bullet' | 'number', items: string[]) => ({
  type: 'list',
  listType,
  tag: listType === 'bullet' ? 'ul' : 'ol',
  start: 1,
  // Each item's value is its ordinal: an ordered list shows every number as "1" without it.
  children: items.map((item, index) => listItem(item, index + 1)),
  direction: 'ltr',
  format: '',
  indent: 0,
  version: 1,
})

const quote = (value: string) => ({
  type: 'quote',
  children: [text(value)],
  direction: 'ltr',
  format: '',
  indent: 0,
  version: 1,
})

const link = (label: string, fields: Record<string, unknown>) => ({
  type: 'link',
  fields,
  children: [text(label)],
  direction: 'ltr',
  format: '',
  indent: 0,
  version: 1,
})

const relationship = (relationTo: string, value: Record<string, unknown>) => ({
  type: 'relationship',
  relationTo,
  value,
  version: 1,
})

const block = (blockType: string, fields: Record<string, unknown>) => ({
  type: 'block',
  fields: { blockType, id: blockType, ...fields },
  format: '',
  version: 2,
})

const editorState = (children: unknown[]) => ({
  root: {
    type: 'root',
    children,
    direction: 'ltr',
    format: '',
    indent: 0,
    version: 1,
  },
})

const article = editorState([
  heading('h2', 'What is Meditation?'),
  paragraph([
    text('Meditation is the art of '),
    text('effortless attention', FORMAT.bold),
    text(' — not forcing the mind, but '),
    text('allowing', FORMAT.italic),
    text(' it to settle. Begin with a '),
    link('guided meditation', {
      linkType: 'internal',
      newTab: false,
      doc: { relationTo: 'meditations', value: { id: 12 } },
    }),
    text(', or read more on the '),
    link('official site', { linkType: 'custom', url: 'https://example.com', newTab: true }),
    text('.'),
  ]),
  heading('h3', 'Finding a Quiet Space'),
  paragraph([text('A calm corner is all you need to begin.')]),
])

const lists = editorState([
  list('number', [
    'Find a quiet place',
    'Set a gentle timer',
    'Return to the breath when it wanders',
  ]),
  list('bullet', ['Sit comfortably', 'Soften your gaze', 'Notice the breath']),
  quote('The quieter you become, the more you are able to hear.'),
])

const figure = editorState([
  {
    type: 'upload',
    relationTo: 'images',
    value: {
      id: 7,
      url: 'https://picsum.photos/seed/richtext-figure/1200/800',
      alt: 'A misty forest',
      width: 1200,
      height: 800,
      credit: 'Katya Denisova',
    },
    fields: { caption: 'Morning light in the forest' },
    version: 1,
  },
])

const reference = editorState([
  relationship('pages', { id: 9, path: 'techniques', title: 'Meditation Techniques' }),
])

const subscribe = {
  id: 2,
  title: 'Monthly letter',
  actionType: 'subscribe',
  confirmationType: 'message',
  fields: [{ blockType: 'email', name: 'email', label: 'Email address', required: true }],
} satisfies EmbeddedForm

const form = editorState([relationship('forms', subscribe)])

// SahajCloud stamps each entry with its `occurrence` among the headings that slugify alike.
const tableOfContents = editorState([
  block('table-of-contents', {
    title: 'In this article',
    headings: [
      { text: 'Benefits', occurrence: 0 },
      { text: 'Practice', occurrence: 0 },
      { text: 'Benefits', occurrence: 1 },
    ],
  }),
  heading('h2', 'Benefits'),
  paragraph([text('Clarity, calm and a steadier mood.')]),
  heading('h2', 'Practice'),
  paragraph([text('Sit comfortably and let your attention rest.')]),
  heading('h2', 'Benefits'),
  paragraph([text('The same words as the first heading, so its link reaches this one.')]),
])

// The server reads the list and attaches it to the block; these items stand in for that read.
const contentIndex = editorState([
  block('content-index', {
    type: 'meditations',
    resolvedItems: [
      [5, 'Meditation for Vishuddhi'],
      [6, 'Meditation for Nabhi'],
      [7, 'Meditation for Agnya'],
    ].map(([id, title]) => ({
      id,
      title,
      href: `/meditations/${id}`,
      thumbnailSrc: `https://picsum.photos/seed/content-index-${id}/800/450`,
    })),
  }),
])

const songs = editorState([block('content-index', { type: 'songs', resolvedTracks: sampleTracks })])

const meta = {
  component: RichText,
  args: { content: article },
  parameters: { layout: 'padded' },
} satisfies Meta<typeof RichText>

export default meta

type Story = StoryObj<typeof meta>

/**
 * A page's body: headings that carry an anchor id, paragraphs with bold and italic, and links,
 * one to a page of ours and one to another site.
 */
export const Default: Story = {}

/** Ordered and bulleted lists, and a quote. */
export const ListsAndQuote: Story = { args: { content: lists } }

/** An uploaded image at its own ratio, in a figure with its credit and the editor's caption. */
export const Figure: Story = { args: { content: figure } }

/** A reference to another page in the text links to that page. */
export const Reference: Story = { args: { content: reference } }

/** A form an editor placed in the text draws in place, ready to fill in. */
export const Form: Story = { args: { content: form } }

/**
 * Links to the page's headings. A heading that repeats another's words takes a `--2` suffix, so
 * its link reaches it and not the first.
 */
export const TableOfContents: Story = { args: { content: tableOfContents } }

/** A list of meditations, lectures or pages that the server resolved, drawn as plain links. */
export const ContentIndex: Story = { args: { content: contentIndex } }

/** A list of songs draws the music library, as the music page does. */
export const Songs: Story = { args: { content: songs } }
