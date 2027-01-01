import { useData } from 'vike-react/useData'
import type { LecturePageData } from './+data'
import { LectureTemplate } from '@/components/templates'
import { useT } from '@/hooks/useT'
import { toLectureData } from '@/lib/content/records/lecture'
import { LivePreviewDocument } from '@/lib/live-preview/document'
import type { Locale } from '@/types/sahajcloud'
import type { LectureData } from '@/lib/content/records/lecture'

/**
 * Full lecture page (/lectures/:id), with site chrome. The head is the route's `+data.ts`, not
 * `LectureTemplate`, which the embed route and the live preview also render.
 *
 * ## It is also what the SahajCloud preview panel points at
 *
 * `/lectures/:id/embed` is not a preview target, so this subscriber is the lecture's only one. It
 * mounts unconditionally, as `/[slug]`'s and the meditation embed's do: `LivePreviewDocument`
 * owns the off-preview case and then renders `children(initialData)` with no subscription.
 */
export function Page() {
  const { lecture, locale } = useData<LecturePageData>()

  return (
    <LivePreviewDocument initialData={lecture} slug="lectures">
      {(liveLecture) => <LectureBody lecture={toLectureData(liveLecture)} locale={locale} />}
    </LivePreviewDocument>
  )
}

/**
 * The page itself.
 *
 * A component rather than a fragment, because `useT` is a hook and the callback
 * above is not a component. `LectureTemplate` draws the visible `<h1>` whenever
 * the lecture has a title, so this only covers the one that has none.
 */
function LectureBody({ lecture, locale }: { lecture: LectureData; locale: Locale }) {
  const t = useT()

  return (
    <>
      {/* `LectureTemplate` draws the visible `<h1>` from the title. Without one
          the page would have no heading at all, so this stands in, unseen. */}
      {lecture.title ? null : <h1 className="sr-only">{t('lecture.a11y.untitled_heading')}</h1>}

      <LectureTemplate lecture={lecture} locale={locale} />
    </>
  )
}
