import { useId } from 'react'
import { Link } from '@/components/atoms'
import type { ResolvedCardItem } from '@/lib/content/blocks'

export interface RelatedContentProps {
  /** Section heading, for example "Related meditations" or "Related lectures". */
  title: string
  /**
   * Server-resolved related cards (see lib/content/related-content.ts). An empty list
   * renders nothing at all.
   */
  items: ResolvedCardItem[]
}

/**
 * A titled list of related links, shown below a meditation or lecture player. It draws no design:
 * the carousel of cards it used to be was removed ahead of a redesign (#404), and it keeps the
 * feed's data path so the redesign only has to draw the items.
 *
 * It renders `null` with no items, so a page with no matches, a degraded fetch, or a non-English
 * locale where meditation titles do not resolve omits the whole section rather than showing a
 * bare heading. `RelatedContentLoader` loads it client-side, so `items` stays empty — and nothing
 * renders — until the slow, edge-cached fetch resolves.
 */
export function RelatedContent({ title, items }: RelatedContentProps) {
  const headingId = useId()

  if (items.length === 0) {
    return null
  }

  return (
    <section aria-labelledby={headingId}>
      <h2 id={headingId}>{title}</h2>
      <ul role="list">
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
