import type { Story, StoryDefault } from '@ladle/react'

import { StoryWrapper, StorySection } from '@/components/ladle'

import { RichText } from './RichText'

export default {
  title: 'Organisms',
} satisfies StoryDefault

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

const paragraph = (children: unknown[], format = '') => ({
  type: 'paragraph',
  children,
  direction: 'ltr',
  format,
  indent: 0,
  version: 1,
})

const heading = (tag: 'h2' | 'h3' | 'h4', value: string) => ({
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
  // value is the item's ordinal — each item must increment or an ordered list
  // renders every number as "1".
  children: items.map((item, index) => listItem(item, index + 1)),
  direction: 'ltr',
  format: '',
  indent: 0,
  version: 1,
})

const quote = (value: string, format = '') => ({
  type: 'quote',
  children: [text(value)],
  direction: 'ltr',
  format,
  indent: 0,
  version: 1,
})

const customLink = (label: string, url: string, newTab = true) => ({
  type: 'link',
  fields: { linkType: 'custom', url, newTab },
  children: [text(label)],
  direction: 'ltr',
  format: '',
  indent: 0,
  version: 1,
})

const internalLink = (label: string, slug: string) => ({
  type: 'link',
  fields: {
    linkType: 'internal',
    newTab: false,
    doc: { relationTo: 'pages', value: { id: 1, slug } },
  },
  children: [text(label)],
  direction: 'ltr',
  format: '',
  indent: 0,
  version: 1,
})

const uploadImage = (alt: string, caption: string, credit: string) => ({
  type: 'upload',
  relationTo: 'images',
  value: {
    id: 7,
    url: 'https://picsum.photos/seed/richtext-figure/1200/800',
    alt,
    width: 1200,
    height: 800,
    credit,
  },
  fields: { caption },
  version: 1,
})

const relationshipNode = (relationTo: string, value: Record<string, unknown>) => ({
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

const imageRef = (seed: string, alt = 'Image', w = 1200, h = 800) => ({
  id: seed,
  url: `https://picsum.photos/seed/${seed}/${w}/${h}`,
  alt,
  width: w,
  height: h,
})

const pageRef = (id: number, slug: string, title: string, description = '') => ({
  id,
  slug,
  title,
  meta: { image: imageRef(slug, title), description },
})

const meditationRef = (id: number, title: string, durationMinutes: number) => ({
  id,
  title,
  durationMinutes,
  thumbnail: imageRef(`med-${id}`, title, 800, 800),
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

const prose = editorState([
  heading('h2', 'What is Meditation?'),
  paragraph([
    text('Meditation is the art of '),
    text('effortless attention', FORMAT.bold),
    text(' — not forcing the mind, but '),
    text('allowing', FORMAT.italic),
    text(' it to settle. Read more on the '),
    internalLink('about page', 'about'),
    text(' or the '),
    customLink('official site', 'https://example.com'),
    text('.'),
  ]),
  heading('h3', 'Finding a Quiet Space'),
  paragraph([text('A calm corner is all you need to begin.')]),
  paragraph([text('An editor can centre a paragraph,')], 'center'),
  paragraph([text('or align it to the right.')], 'right'),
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
  uploadImage('A misty forest', 'Morning light in the forest', 'Katya Denisova'),
])

const reference = editorState([
  relationshipNode('pages', { id: 9, slug: 'techniques', title: 'Meditation Techniques' }),
])

// SahajCloud stamps each entry with its `occurrence` among the headings sharing its slug.
const tableOfContents = editorState([
  block('table-of-contents', {
    title: 'In this article',
    headings: [
      { slug: 'benefits', text: 'Benefits', level: 2, occurrence: 0 },
      { slug: 'practice', text: 'Practice', level: 2, occurrence: 0 },
      { slug: 'benefits', text: 'Benefits', level: 2, occurrence: 1 },
    ],
  }),
  heading('h2', 'Benefits'),
  paragraph([text('Clarity, calm and a steadier mood.')]),
  heading('h2', 'Practice'),
  paragraph([text('Sit comfortably and let your attention rest.')]),
  heading('h2', 'Benefits'),
  paragraph([text('The same words as the first heading, so the link reaches this one.')]),
])

// The server fetches the list and attaches it; this fixture stands in for that read.
const contentIndex = editorState([
  block('content-index', {
    type: 'pages',
    limit: 6,
    pageFilters: ['wisdom', 'lifestyle'],
    apiEndpoint: '/api/pages?where[tags][in]=wisdom,lifestyle&limit=6',
    resolvedItems: [
      {
        id: 1,
        title: 'What is Meditation?',
        href: '#',
        thumbnailSrc: 'https://picsum.photos/seed/ci1/800/450',
        aspectRatio: 'video',
      },
      {
        id: 2,
        title: 'The Benefits of Daily Practice',
        href: '#',
        thumbnailSrc: 'https://picsum.photos/seed/ci2/800/450',
        aspectRatio: 'video',
      },
      {
        id: 3,
        title: 'Getting Started',
        href: '#',
        thumbnailSrc: 'https://picsum.photos/seed/ci3/800/450',
        aspectRatio: 'video',
      },
    ],
  }),
])

const undrawnBlocks = editorState([
  // Full-bleed hero
  block('splash', {
    layout: 'countdown',
    images: [
      imageRef('splash-a', 'Splash A', 1600, 900),
      imageRef('splash-b', 'Splash B', 1600, 900),
    ],
    title: 'Meditate for Better Mental Health',
    subtitle: 'Making a start is easier than you think.',
    actionText: 'Try it now',
    actionURL: '#',
  }),
  // Text box: all three image positions (left, right side layouts, and overlay)
  block('textbox', {
    imagePosition: 'left',
    title: 'Get Connected',
    text: 'Meditation is even stronger when shared. Discover free collective meditations near you.',
    buttonText: 'Classes near me',
    buttonUrl: '#',
    image: imageRef('textbox-left', 'Group class', 900, 1200),
  }),
  block('textbox', {
    imagePosition: 'right',
    title: 'Learn the Technique',
    text: 'A few minutes a day is enough to begin a steady practice.',
    buttonText: 'Start now',
    buttonUrl: '#',
    image: imageRef('textbox-right', 'Meditating', 900, 1200),
  }),
  // Ancient Wisdom styling applies only to the side (non-overlay) layouts
  block('textbox', {
    imagePosition: 'left',
    wisdomStyle: true,
    title: 'Ancient Wisdom',
    subtitle: 'Timeless teachings',
    text: 'For thousands of years, seekers have turned inward to discover a deeper truth.',
    buttonText: 'Explore',
    buttonUrl: '#',
    image: imageRef('textbox-wisdom', 'Manuscript', 900, 1200),
  }),
  // Overlay variant exercises the overlay-only conditional fields
  // (textPosition / textColor) plus subtitle, with light text over the image
  block('textbox', {
    imagePosition: 'overlay',
    textPosition: 'center',
    textColor: 'light',
    title: 'Get Connected',
    subtitle: 'Collective meditation',
    text: 'Meditation is even stronger when shared. Discover free collective meditations near you.',
    buttonText: 'Classes near me',
    buttonUrl: '#',
    image: imageRef('textbox', 'Group class', 1600, 900),
  }),
  block('quote', {
    title: 'On Kundalini',
    text: 'This Kundalini is the spiritual mother of every individual.',
    credit: 'Shri Mataji Nirmala Devi',
    caption: 'Public Program, London, 1978',
  }),
  block('image-gallery', {
    items: [
      imageRef('g1', 'Gallery one', 800, 600),
      { ...imageRef('g2', 'Gallery two', 600, 800), credit: 'Prasad Beaven' },
      imageRef('g3', 'Gallery three', 1200, 800),
      imageRef('g4', 'Gallery four', 800, 800),
      imageRef('g5', 'Gallery five', 900, 1200),
      imageRef('g6', 'Gallery six', 1200, 675),
    ],
  }),
  // Layout — every style
  block('layout', {
    style: 'accordion',
    title: 'Frequently asked',
    items: [
      {
        id: 'q1',
        title: 'How much does it cost?',
        text: 'Classes are always 100% free of charge.',
      },
      {
        id: 'q2',
        title: 'What do I bring?',
        text: 'No equipment is required — just an open mind.',
      },
      { id: 'q3', title: 'Do I need experience?', text: 'None at all. Everyone is welcome.' },
    ],
  }),
  block('layout', {
    style: 'tabs',
    title: 'The three channels',
    useColumnsOnDesktop: true,
    items: [
      {
        id: 't1',
        title: 'Left',
        titleUrl: '#left',
        text: 'Emotions and desires.',
        image: imageRef('tab1', 'Left', 1200, 675),
      },
      {
        id: 't2',
        title: 'Center',
        titleUrl: '#center',
        text: 'Our evolution.',
        image: imageRef('tab2', 'Center', 1200, 675),
      },
      {
        id: 't3',
        title: 'Right',
        titleUrl: '#right',
        text: 'Action and planning.',
        image: imageRef('tab3', 'Right', 1200, 675),
      },
    ],
  }),
  block('layout', {
    style: 'grid',
    title: 'Explore the chakras',
    items: [
      {
        id: 'gr1',
        title: 'Mooladhara',
        titleUrl: '#',
        text: 'Innocence and wisdom.',
        image: imageRef('grid1', 'Mooladhara', 1200, 675),
      },
      {
        id: 'gr2',
        title: 'Swadisthan',
        titleUrl: '#',
        text: 'Creativity.',
        image: imageRef('grid2', 'Swadisthan', 1200, 675),
      },
      {
        id: 'gr3',
        title: 'Nabhi',
        titleUrl: '#',
        text: 'Satisfaction.',
        image: imageRef('grid3', 'Nabhi', 1200, 675),
      },
    ],
  }),
  block('layout', {
    style: 'list',
    title: 'Steps of the practice',
    items: [
      {
        id: 'l1',
        title: 'Raise the Kundalini',
        text: 'Place your left hand in front of your body and raise it.',
        image: imageRef('list1', 'Step 1', 1200, 675),
      },
      {
        id: 'l2',
        title: 'Tie a knot',
        text: 'When you reach the top of your head, tie a knot.',
        image: imageRef('list2', 'Step 2', 1200, 675),
      },
    ],
  }),
  block('layout', {
    style: 'textList',
    title: 'How to do it',
    items: [
      { id: 'tl1', title: 'Step 1', text: 'Raise the Kundalini energy.' },
      { id: 'tl2', title: 'Step 2', text: 'Tie a knot at the top of the head.' },
      { id: 'tl3', title: 'Step 3', text: 'Repeat three times in total.' },
    ],
  }),
  // Showcase — populated relationships
  block('showcase', {
    items: [
      { relationTo: 'meditations', value: meditationRef(5, 'Morning Meditation', 10) },
      { relationTo: 'pages', value: pageRef(2, 'about', 'About Sahaja') },
      { relationTo: 'meditations', value: meditationRef(6, 'Evening Calm', 15) },
      { relationTo: 'pages', value: pageRef(3, 'techniques', 'Techniques') },
    ],
  }),
  // Subtle system — all twelve relationships
  block('subtle-system', {
    left: pageRef(61, 'left-channel', 'Left Channel', 'The channel of our desires and emotions.'),
    right: pageRef(60, 'right-channel', 'Right Channel', 'The channel of action and planning.'),
    center: pageRef(62, 'central-channel', 'Central Channel', 'The channel of our evolution.'),
    mooladhara: pageRef(52, 'mooladhara-chakra', 'Mooladhara Chakra', 'Innocence and wisdom.'),
    swadhistan: pageRef(
      53,
      'swadhistan-chakra',
      'Swadhistan Chakra',
      'Creativity and pure attention.',
    ),
    nabhi: pageRef(54, 'nabhi-chakra', 'Nabhi Chakra', 'Satisfaction and generosity.'),
    void: pageRef(55, 'void-chakra', 'Void', 'The ocean of illusion.'),
    anahat: pageRef(56, 'heart-chakra', 'Anahata Chakra', 'Love and security.'),
    vishuddhi: pageRef(
      57,
      'vishuddhi-chakra',
      'Vishuddhi Chakra',
      'Communication and collectivity.',
    ),
    agnya: pageRef(58, 'agnya-chakra', 'Agnya Chakra', 'Forgiveness and humility.'),
    sahasrara: pageRef(
      59,
      'sahasrara-chakra',
      'Sahasrara Chakra',
      'Integration and self-realisation.',
    ),
    kundalini: pageRef(63, 'kundalini', 'Kundalini', 'The maternal spiritual energy.'),
  }),
  // Standalone CTA
  block('button', { text: 'Join a group meditation', url: '#' }),
])

/**
 * RichText — a SahajCloud document as plain semantic HTML. It draws no design of its own until the
 * redesign (#404).
 */
export const Default: Story = () => (
  <StoryWrapper>
    <StorySection
      description="Headings carry an anchor id, and links go through the Link atom."
      title="Text"
    >
      <RichText content={prose} />
    </StorySection>

    <StorySection title="Lists and quotes">
      <RichText content={lists} />
    </StorySection>

    <StorySection
      description="An uploaded image at its own ratio, with its credit and its caption."
      title="Image"
    >
      <div className="max-w-2xl">
        <RichText content={figure} />
      </div>
    </StorySection>

    <StorySection
      description="A reference to another document links to its page. A form reference renders the form: see the Form Builder story."
      title="Reference"
    >
      <RichText content={reference} />
    </StorySection>

    <StorySection
      description="Plain links to the headings. A heading that repeats another's words takes a `--2` suffix, so its link reaches it and not the first."
      title="Table of contents"
    >
      <RichText content={tableOfContents} />
    </StorySection>

    <StorySection
      description="A list resolved by the server. A list of songs renders the music library: see its own story."
      title="Content index"
    >
      <RichText content={contentIndex} />
    </StorySection>

    <StorySection
      description="Every other custom block SahajCloud can send. Each renders nothing until the redesign draws it (empty below)."
      title="Blocks not drawn yet"
    >
      <RichText content={undrawnBlocks} />
    </StorySection>

    <div />
  </StoryWrapper>
)

Default.storyName = 'Rich Text'
