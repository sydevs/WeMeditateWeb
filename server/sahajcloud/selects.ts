import type {
  PagesSelect,
  MeditationsSelect,
  LecturesSelect,
  AlbumsSelect,
  AppCardsSelect,
  FormsSelect,
  ImagesSelect,
  AuthorsSelect,
  SongsSelect,
  SongTagsSelect,
  UserChoicesSelect,
  VideosSelect,
  WmWebConfigSelect,
} from '@/types/payload/payload-types'
import type { EmbeddedForm } from '@/lib/content/records/form'
import type { ImageFields } from '@/lib/content/records/image'
import type { LectureFields } from '@/lib/content/records/lecture'
import type { MeditationFields } from '@/lib/content/records/meditation'
import type { AuthorFields, NavPage, PageFields, VideoFields } from '@/lib/content/records/page'
import type { AlbumFields, SongFields, SongTagFields } from '@/lib/content/records/song'
import type { WebConfig } from '@/lib/content/records/web-config'

// ===== Field selection, required by the SahajCloud API query-validation hook =====
// The backend rejects a read omitting `select`, and depth > 1 without `populate`. Each constant is
// typed against a generated *Select interface, so a SahajCloud schema change is a compile error
// here rather than a silent 400. ⚠ An upload's `url` needs `filename` selected too, or it is null.

/**
 * A `select` naming every field of `T`, so dropping one that its reader needs cannot compile. A
 * group is `true` for all of it, or names its own fields. `id` always comes back.
 */
type SelectOf<T> = { [K in Exclude<keyof T, 'id'>]: true | SelectOf<NonNullable<T[K]>> }

/** Image fields needed wherever an Image relationship/upload is populated. */
export const IMAGE_POPULATE = {
  images: {
    url: true,
    filename: true,
    alt: true,
    width: true,
    height: true,
  } satisfies ImagesSelect<true> & SelectOf<Omit<ImageFields, 'credit'>>,
}

/** Fields rendered for a full Page (PageTemplate): body, author byline,
 * featured video, SEO meta, plus slug/draft status. `tags` is read by the
 * head, not the body: an author or a tag is what makes a page an article
 * rather than a standing page (lib/seo/content-seo.ts). */
export const PAGE_SELECT = {
  title: true,
  content: true,
  slug: true,
  // Virtual, and naming it alone is enough: SahajCloud puts its inputs back first (SahajCloud#1084).
  path: true,
  createdAt: true,
  // `dateModified` on an article, beside `datePublished` from `createdAt`.
  updatedAt: true,
  _status: true,
  author: true,
  featuredVideo: true,
  tags: true,
  meta: { title: true, description: true, image: true },
} satisfies PagesSelect<true> & SelectOf<PageFields>

/**
 * The one field the `hreflang` read needs.
 *
 * Read with `locale: 'all'`, so `_status` comes back as a per-locale map
 * rather than one locale's value. `pages` opts into
 * `versions.drafts.localizeStatus` upstream (SahajCloud#718), which is what
 * makes that map exist.
 */
export const PAGE_STATUS_SELECT = { _status: true } satisfies PagesSelect<true>

/** Author fields the byline renders (photo populates via `images` at depth 2). */
const AUTHOR_POPULATE = {
  name: true,
  title: true,
  // The `Person` node an article's byline publishes.
  description: true,
  slug: true,
  countryCode: true,
  yearsMeditating: true,
  photo: true,
} satisfies AuthorsSelect<true> & SelectOf<AuthorFields>

/** Video fields the VideoPlayer renders (thumbnail populates via `images`). */
const VIDEO_POPULATE = {
  hlsUrl: true,
  previewUrl: true,
  title: true,
  thumbnail: true,
  subtitles: true,
} satisfies VideosSelect<true> & SelectOf<VideoFields>

/** Narrow page fields for pages embedded in another page's content. */
const EMBEDDED_PAGE_SELECT = {
  title: true,
  slug: true,
  path: true,
  meta: { image: true, description: true },
} satisfies PagesSelect<true>

/** Narrow meditation fields for showcase / content-index cards. */
const EMBEDDED_MEDITATION_SELECT = {
  title: true,
  thumbnail: true,
  durationMinutes: true,
} satisfies MeditationsSelect<true>

/** Narrow lecture fields. No public web route exists yet. Selected only to limit payload size. */
const EMBEDDED_LECTURE_SELECT = {
  title: true,
  thumbnail: true,
} satisfies LecturesSelect<true>

/** Narrow album fields for showcase cards (artwork thumbnail). */
const EMBEDDED_ALBUM_SELECT = {
  title: true,
  artwork: true,
} satisfies AlbumsSelect<true>

/** Minimal app-card fields. No public web route exists. Selected only to limit payload size. */
const EMBEDDED_APP_CARD_SELECT = {
  label: true,
} satisfies AppCardsSelect<true>

/**
 * A form embedded in page content, as `FormBuilder` renders and submits it. ⚠ **Narrow on purpose,
 * not for payload size:** a collection absent from `populate` comes back fully populated, and a
 * form's `recipient` is a relationship to `managers`, so omitting this entry serializes a manager's
 * record into the page's hydration payload. `SelectOf` ties the list to its type.
 */
// `actionType` is what the submission's `type` comes from. Who a message is delivered to is
// SahajCloud's business and never the browser's, which is why `recipient` is not here.
const EMBEDDED_FORM_SELECT = {
  title: true,
  fields: true,
  submitButtonLabel: true,
  confirmationType: true,
  confirmationMessage: true,
  redirect: true,
  actionType: true,
} satisfies FormsSelect<true> & SelectOf<EmbeddedForm>

/**
 * Populate map for a full Page read (depth 3). The backend rejects a
 * depth > 1 read without `populate`. Each entry both enables a relationship
 * to populate and restricts it to the fields the frontend renders. Beyond
 * the author and video byline, this covers the collections referenced from
 * `content` blocks (showcase, subtle-system, image galleries), so they
 * resolve titles, slugs, and thumbnails instead of degrading.
 */
export const PAGE_POPULATE = {
  // `credit` only here: no other read renders one, and the config's images
  // are serialised into every page's HTML.
  images: { ...IMAGE_POPULATE.images, credit: true } satisfies ImagesSelect<true> &
    SelectOf<ImageFields>,
  authors: AUTHOR_POPULATE,
  videos: VIDEO_POPULATE,
  pages: EMBEDDED_PAGE_SELECT,
  meditations: EMBEDDED_MEDITATION_SELECT,
  lectures: EMBEDDED_LECTURE_SELECT,
  albums: EMBEDDED_ALBUM_SELECT,
  'app-cards': EMBEDDED_APP_CARD_SELECT,
  forms: EMBEDDED_FORM_SELECT,
}

/** Global config fields: the `pages` relationships the layout needs, `homePage`
 * (whose slug `/` reads), and `audiences` (the site's fixed audience set the
 * lectures /for-audience feed uses). */
export const WEB_CONFIG_SELECT = {
  availableLocales: true,
  homePage: true,
  featuredPages: true,
  featuredArticles: true,
  classPages: true,
  knowledgePages: true,
  infoPages: true,
  audiences: true,
} satisfies WmWebConfigSelect<true> & SelectOf<WebConfig>

/** The fields a config page relationship comes back with. */
const NAV_PAGE_SELECT = {
  title: true,
  slug: true,
  path: true,
  meta: { title: true, image: true, description: true },
} satisfies PagesSelect<true> & SelectOf<NavPage>

/**
 * Populates the global's page relationships at depth 2, with only what the chrome renders, because
 * the config is serialised into every page's HTML. Required because the backend rejects a
 * depth > 1 read without `populate`.
 *
 * shortcut: `populate` is per collection, so every config page carries its description, not only
 * the `classPages` that render one — ~20 B each while unset, ~160 B once written. Strip it from
 * the other lists in `getWebConfig` if the payload is ever measured as a problem.
 */
export const WEB_CONFIG_POPULATE = {
  images: IMAGE_POPULATE.images,
  pages: NAV_PAGE_SELECT,
}

// ===== What a `content-index` block's list draws (content-index.ts) =====

export const PAGE_INDEX_SELECT = {
  title: true,
  slug: true,
  path: true,
  meta: true,
  tags: true,
} satisfies PagesSelect<true>

/** `duration` prints the track's length, and `thumbnailURL` stands in for a missing album cover. */
export const SONG_INDEX_SELECT = {
  title: true,
  album: true,
  url: true,
  filename: true,
  thumbnailURL: true,
  duration: true,
  tags: true,
} satisfies SongsSelect<true> & SelectOf<SongFields>

/** `song-tags` needs its `title`: it is what a filter pill shows. */
export const SONG_INDEX_POPULATE = {
  albums: { artist: true, artistUrl: true, artwork: true } satisfies AlbumsSelect<true> &
    SelectOf<AlbumFields>,
  'song-tags': { slug: true, title: true } satisfies SongTagsSelect<true> & SelectOf<SongTagFields>,
  images: { url: true, filename: true } satisfies ImagesSelect<true> &
    SelectOf<Pick<ImageFields, 'url'>>,
}

/** A choice's `url` is its icon. */
export const USER_CHOICE_INDEX_SELECT = {
  title: true,
  color: true,
  url: true,
  filename: true,
  morningMeditation: true,
  afternoonMeditation: true,
  eveningMeditation: true,
} satisfies UserChoicesSelect<true>

/**
 * A meditation read by id. `title` is unlocalized, which is what lets that read send `locale=all`
 * (AGENTS.md) without it coming back as a per-locale map.
 */
export const MEDITATION_INDEX_SELECT = { title: true } satisfies MeditationsSelect<true>

/**
 * Fields rendered for a Meditation (MeditationTemplate) plus draft status. `locale` is not
 * rendered: it is the language the recording was made in, which the full route sends a reader to.
 */
export const MEDITATION_SELECT = {
  locale: true,
  url: true,
  filename: true,
  title: true,
  // Exact seconds. `durationMinutes` is this rounded up, for a card.
  duration: true,
  frames: true,
  thumbnail: true,
  _status: true,
} satisfies MeditationsSelect<true> & SelectOf<MeditationFields>

/**
 * Fields for a Lecture. `fullLecture` is selected so a clip can reach its
 * parent's `metadata`, the playback source. See LECTURE_POPULATE.
 */
export const LECTURE_SELECT = {
  type: true,
  title: true,
  thumbnail: true,
  startTime: true,
  stopTime: true,
  subtitles: true,
  metadata: true,
  fullLecture: true,
} satisfies LecturesSelect<true> & SelectOf<LectureFields>

/**
 * Populate map for a Lecture read at depth 2. `lectures: LECTURE_SELECT`
 * self-populates a clip's `fullLecture` relationship with the parent's
 * fields, most importantly `metadata`. This lets a clip resolve its HLS
 * URL, duration, and base subtitles. `images` populates the thumbnail
 * upload.
 */
export const LECTURE_POPULATE = {
  images: IMAGE_POPULATE.images,
  lectures: LECTURE_SELECT,
}
