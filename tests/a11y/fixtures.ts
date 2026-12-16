/**
 * The pages `page-types.test.tsx` runs axe over. Each is the smallest document that still renders
 * the real chrome — the main menu with its knowledge group, the footer's links and its language
 * links — because stubbing those away leaves the gate measuring the fixture instead of the site.
 *
 * **Pre-mortem.** These assume a `WebConfig` whose four page lists carry `title` and `slug`, and
 * that the chrome reads only those plus `availableLocales`. Checked against
 * `layouts/useSiteNav.ts`, `layouts/SiteMenu.tsx` and `layouts/LayoutChrome.tsx`, the only
 * readers. The content fixtures assume the serialized-Lexical shape
 * `components/organisms/RichText/RichText.tsx` reads.
 */

import type { AtlasSeoResponse } from '@/types/atlas'
import type { Lecture, Meditation, Page, WebConfig } from '@/types/sahajcloud'

const IMAGE = {
  url: 'https://imagedelivery.net/acct/fixture-image/public',
  alt: 'Meditators in a garden',
  width: 1600,
  height: 900,
}

const page = (slug: string, title: string) => ({ id: slug.length, slug, title })

/** Every nav surface configured, so the menu's group and both footer lists render. */
export const webConfig = {
  homePage: page('index', 'Home'),
  availableLocales: ['en', 'fr'],
  featuredPages: [page('meditate-now', 'Meditate Now'), page('music', 'Music')],
  knowledgePages: [page('about-meditation', 'About Meditation'), page('chakras', 'Chakras')],
  classPages: [page('classes', 'Classes Near Me')],
  infoPages: [page('contact', 'Contact')],
} as unknown as WebConfig

const root = (children: unknown[]) => ({
  root: { type: 'root', children, direction: 'ltr', format: '', indent: 0, version: 1 },
})

const block = (blockType: string, fields: Record<string, unknown>) => ({
  type: 'block',
  fields: { blockType, ...fields },
})

const paragraph = (text: string) => ({
  type: 'paragraph',
  children: [{ type: 'text', text, version: 1, detail: 0, format: 0, mode: 'normal', style: '' }],
  direction: 'ltr',
  format: '',
  indent: 0,
  version: 1,
})

const heading = (tag: string, text: string) => ({ ...paragraph(text), type: 'heading', tag })

/** A populated image upload, as the editor embeds one in the body. */
const upload = (caption: string) => ({
  type: 'upload',
  relationTo: 'images',
  value: { id: 4, credit: 'Fixture credit', ...IMAGE },
  fields: { caption },
  version: 1,
})

/**
 * The home page: a block the bare render does not draw, which must leave no
 * trace, then body copy and a `content-index` list of links.
 */
export const homePage = {
  ...page('index', 'We Meditate'),
  content: root([
    block('splash', {
      layout: 'default',
      images: [IMAGE],
      title: 'Meditation is your own discovery',
      actionText: 'Start now',
      actionURL: '/meditate-now',
      textColor: 'light',
    }),
    paragraph('Meditation is your own discovery. It is free, guided, and yours to keep.'),
    heading('h2', 'Where to begin'),
    block('content-index', {
      type: 'pages',
      resolvedItems: [
        { id: 1, title: 'What is meditation?', href: '/what-is-meditation' },
        { id: 2, title: 'The first experience', href: '/first-experience' },
      ],
    }),
  ]),
  author: null,
  featuredVideo: null,
  meta: null,
} as unknown as Page

/**
 * An article: the title, a byline, body copy under two levels of heading, and
 * a captioned image. The headings are the shape `heading-order` reads.
 */
export const articlePage = {
  ...page('best-time-to-meditate', 'The Best Time To Meditate'),
  content: root([
    paragraph('Morning and evening both work. What matters is that you return.'),
    heading('h2', 'Why the morning helps'),
    paragraph('Attention is quietest before the day asks anything of it.'),
    upload('A garden at first light'),
    heading('h3', 'If you miss a day'),
    paragraph('Sit the next one.'),
    heading('h2', 'Questions people ask'),
    paragraph('Ten minutes is a good start, anywhere quiet.'),
  ]),
  author: {
    id: 3,
    name: 'Shri Mataji Nirmala Devi',
    countryCode: 'IN',
    yearsMeditating: 40,
    photo: IMAGE,
  },
  featuredVideo: null,
  meta: { title: 'The Best Time To Meditate', description: 'When to sit, and why.', image: null },
} as unknown as Page

/**
 * `/music-for-meditation`: the one `content-index` block of type `songs` that
 * page really carries, with its list resolved as `server/content-index.ts`
 * hands it over.
 *
 * **Pre-mortem.** Read from the live page on 2026-12-16
 * (`/api/pages?where[slug][equals]=music-for-meditation`): its body holds that
 * block and nothing else. The tracks are the shape `contentIndexTrack` in
 * `lib/content/blocks.ts` returns — the tag `id` is the SongTag slug and the
 * `label` its title, and `creditURL` is the album's `artistUrl`, which 14 of
 * the page's 27 songs leave empty. Both shapes are here, because an empty
 * href is the one `Link` refuses, so only a credited one is a second tab stop.
 */
export const musicPage = {
  ...page('music-for-meditation', 'Music for Meditation'),
  content: root([
    block('content-index', {
      type: 'songs',
      resolvedTracks: [
        {
          url: 'https://assets.sydevelopers.com/bhairavi.mp3',
          title: 'Bhairavi',
          credit: 'Shakthidhar Iyer',
          creditURL: 'https://www.shakthidhar.com/',
          thumbnailURL: IMAGE.url,
          duration: 412,
          tags: [{ id: 'strings', label: 'Strings' }],
        },
        {
          url: 'https://assets.sydevelopers.com/shlokas-agya.mp3',
          title: 'Shlokas | Agya',
          credit: 'Nicki Wells',
          creditURL: '',
          thumbnailURL: IMAGE.url,
          duration: 137,
          tags: [{ id: 'vocals', label: 'Vocals' }],
        },
        {
          url: 'https://assets.sydevelopers.com/raga-malkauns.mp3',
          title: 'Raga Malkauns',
          credit: 'Koushik Aithal',
          creditURL: 'https://sahajsongs.bandcamp.com/album/music-and-meditation',
          thumbnailURL: IMAGE.url,
          duration: 0,
          tags: [{ id: 'flute', label: 'Flute' }],
        },
      ],
    }),
  ]),
  author: null,
  featuredVideo: null,
  meta: null,
} as unknown as Page

export const meditation = {
  id: 105,
  title: 'Letting The Day Settle',
  url: 'https://example.invalid/audio/105.mp3',
  durationMinutes: 12,
  thumbnail: IMAGE,
  frames: null,
} as unknown as Meditation

/**
 * The raw lecture both lecture routes carry, as a SahajCloud read returns one.
 *
 * **Pre-mortem.** Checked against `LECTURE_SELECT` in
 * `server/sahajcloud/` and `parseLectureMetadata` in
 * `lib/content/lecture-shape.ts`.
 */
export const lecture = {
  id: 42,
  type: 'full',
  title: 'Attention And Awareness',
  thumbnail: IMAGE,
  metadata: {
    hlsUrl: 'https://example.invalid/hls/42.m3u8',
    duration: 900,
  },
} as unknown as Lecture

/**
 * `/map`'s landing document — the body a crawler reads before the widget mounts.
 *
 * **Pre-mortem.** `AtlasContent` dispatches on `type`, not on a `kind` field,
 * and the `root` variant carries `id: null` and a `content.paragraphs` list.
 * Checked against the `AtlasSeoResponse` union in `types/atlas.ts` and
 * the switch in `pages/map/_components/AtlasContent.tsx` — an unrecognised
 * discriminator renders nothing at all, which is how this fixture first served
 * a `/map` with no heading.
 */
export const atlasSeo: AtlasSeoResponse = {
  type: 'root',
  id: null,
  route: '/',
  locale: 'en',
  title: 'Find a free meditation class near you',
  description: 'Classes run by volunteers, everywhere.',
  canonical: 'https://wemeditate.com/map',
  alternates: [],
  openGraph: { 'og:image': IMAGE.url } as AtlasSeoResponse['openGraph'],
  jsonLd: '{}',
  breadcrumbs: [],
  content: {
    paragraphs: [
      'Every class on this map is free.',
      'Search by place, or open the map and look around.',
    ],
  },
}
