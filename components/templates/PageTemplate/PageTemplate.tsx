/**
 * PageTemplate renders a SahajCloud page as unstyled semantic HTML.
 *
 * The current design was removed ahead of a redesign (#404), so this draws no
 * layout: the page's title, its featured video, its author's name, then its
 * rich text. `[slug]` renders it published and under the preview panel alike,
 * so an editor sees the page. The head is built in the route's `+data.ts`,
 * never here: the live preview shares this template and is not a URL to point
 * a crawler at.
 *
 * @example
 * <PageTemplate page={pageData} />
 */

import type { PageFields } from '@/lib/content/records/page'
import { RichText } from '@/components/organisms'
import { VideoPlayer } from '@/components/molecules'
import { isPopulated } from '@/lib/content/payload-relationships'
import { populatedImageUrl } from '@/lib/content/records/image'

export interface PageTemplateProps {
  /** Page data from PayloadCMS */
  page: PageFields
}

export function PageTemplate({ page }: PageTemplateProps) {
  const author = isPopulated(page.author) ? page.author : null
  const video = isPopulated(page.featuredVideo) ? page.featuredVideo : null

  return (
    <article>
      {/* The page's one `<h1>`, always: no block below draws a title of its own. */}
      <h1>{page.title}</h1>

      {video && video.hlsUrl ? (
        <VideoPlayer
          hlsUrl={video.hlsUrl}
          poster={populatedImageUrl(video.thumbnail)}
          subtitles={video.subtitles}
          title={video.title}
        />
      ) : null}

      {author ? <p>{author.name}</p> : null}

      <RichText content={page.content ?? undefined} />
    </article>
  )
}
