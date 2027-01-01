/**
 * Shared rules for where a page sits in the site nav.
 *
 * One primitive per nav group, so every consumer of "is this page in that
 * section" reads the same answer.
 *
 * Kept framework-free, so the rule stays unit-testable without rendering.
 */
import type { PageFields } from '@/lib/content/records/page'
import type { WebConfig } from '@/lib/content/records/web-config'

/**
 * True when `page` is one of the pages the knowledge menu lists.
 *
 * The header draws that menu and the page's `BreadcrumbList` claims a trail
 * through it (`lib/seo/content-seo.ts`), so the two read one rule.
 */
export function isKnowledgePage(
  page: Pick<PageFields, 'slug'>,
  settings: Pick<WebConfig, 'knowledgePages'>,
): boolean {
  return settings.knowledgePages.some((knowledge) => knowledge.slug === page.slug)
}
