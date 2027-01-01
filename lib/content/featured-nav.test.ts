import { describe, it, expect } from 'vitest'
import type { Page } from '@/types/payload/payload-types'
import type { WebConfig } from '@/lib/content/records/web-config'
import { isKnowledgePage } from './featured-nav'

/** Minimal knowledge-page list keyed by slug. Only `slug` is read. */
function knowledge(slugs: string[]): Pick<WebConfig, 'knowledgePages'> {
  return { knowledgePages: slugs.map((slug) => ({ slug }) as Page) }
}

describe('isKnowledgePage', () => {
  it('is true for a page the knowledge menu lists', () => {
    expect(isKnowledgePage({ slug: 'kundalini' }, knowledge(['kundalini', 'chakras']))).toBe(true)
  })

  it('is false for a page it does not list, and for an empty menu', () => {
    expect(isKnowledgePage({ slug: 'about' }, knowledge(['kundalini']))).toBe(false)
    expect(isKnowledgePage({ slug: 'kundalini' }, knowledge([]))).toBe(false)
  })
})
