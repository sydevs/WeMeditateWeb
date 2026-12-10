import { useId } from 'react'
import { Link } from '@/components/atoms/Link'
import type { ResolvedCardItem } from '@/lib/content/blocks'

export interface RelatedContentProps {
  /** Section heading, for example "Related meditations" or "Related lectures". */
  title: string
  /**
   * Server-resolved related cards (see lib/content/related-content.ts). An empty list
   * renders nothing at all.
   */
  items: ResolvedCardItem[]
  className?: string
}

/**
 * RelatedContent is a titled list of related links, shown below a meditation
 * or lecture player.
 *
 * It draws no design: the carousel of cards it used to be was removed ahead of
 * a redesign (#404). It keeps the feed's data path, so the redesign only has
 * to draw the items.
 *
 * It renders `null` when there are no items, so a page with no matches, or
 * a degraded or empty fetch, or a non-English locale where meditation
 * titles do not resolve, omits the whole section instead of showing a bare
 * heading. RelatedContentLoader loads it client-side, so `items` stays
 * empty until the slow, edge-cached related-content fetch resolves. Nothing
 * renders meanwhile.
 */
export function RelatedContent({ title, items, className }: RelatedContentProps) {
  const headingId = useId()

  if (items.length === 0) {
    return null
  }

  return (
    <section aria-labelledby={headingId} className={className}>
      <h2 id={headingId}>{title}</h2>
      <ul>
        {items.map((item) => (
          <li key={item.id}>
            <Link href={item.href} variant="unstyled">
              {item.title}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
