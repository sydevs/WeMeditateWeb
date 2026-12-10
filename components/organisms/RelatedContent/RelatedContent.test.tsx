import { describe, it, expect } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { RelatedContent } from './RelatedContent'
import type { ResolvedCardItem } from '@/lib/content/blocks'

const item = (id: number, title: string): ResolvedCardItem => ({
  id,
  title,
  href: `/meditations/${id}`,
  thumbnailSrc: `https://picsum.photos/seed/${id}/800/450`,
  aspectRatio: 'video',
  playButton: true,
  durationMinutes: 12,
})

describe('RelatedContent', () => {
  it('renders a titled list with a link per item when items are present', () => {
    const html = renderToStaticMarkup(
      <RelatedContent items={[item(1, 'Alpha'), item(2, 'Beta')]} title="Related meditations" />,
    )

    expect(html).toContain('Related meditations</h2>')
    expect(html.match(/<li>/g)).toHaveLength(2)
    expect(html).toContain('Alpha')
    expect(html).toContain('Beta')
    expect(html).toContain('href="/meditations/1"')
    expect(html).toContain('href="/meditations/2"')
    // The section is named by its own heading.
    const headingId = /<h2 id="([^"]+)"/.exec(html)?.[1]

    expect(headingId).toBeTruthy()
    expect(html).toContain(`aria-labelledby="${headingId}"`)
  })

  it('renders nothing when there are no items (empty section omitted, not a bare heading)', () => {
    const html = renderToStaticMarkup(<RelatedContent items={[]} title="Related meditations" />)

    expect(html).toBe('')
  })
})
