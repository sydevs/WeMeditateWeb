/**
 * `GET /api/related-meditations/:lectureId` — meditations related to a lecture, for the lecture
 * player. Not audience-gated.
 *
 * The related-content endpoints (SahajCloud #523) rank by subtle-system-node overlap on the
 * server, and a cold one takes about 5 to 12 seconds, which inside a Vike `data()` hook blocks SSR
 * and trips the slow-hook warning. So the player pages render immediately and load from this route
 * on the client (see RelatedContentLoader); SahajCloud marks it edge-cacheable, so the slow call
 * is paid once per colo per window.
 */

import type { Hono } from 'hono'
import { getRelatedMeditations, type SahajCloudEnv } from '@/server/sahajcloud'
import { idSchema } from '@/server/validation'
import { parseLocale } from '@/lib/i18n/locales'
import { relatedMeditationsToCards } from '@/lib/content/related-content'
import { relatedAnswer } from '@/server/routes/api/_related'

export function registerRelatedMeditations(app: Hono<SahajCloudEnv>): void {
  app.get('/api/related-meditations/:lectureId', async (c) => {
    let id: string

    try {
      id = idSchema.parse(c.req.param('lectureId'))
    } catch {
      return c.json({ items: [] }, 400)
    }

    // Related content never 500s. Degrade to an empty section on any failure.
    try {
      const cards = await getRelatedMeditations({ id, locale: parseLocale(c.req.query('locale')) })

      return relatedAnswer(cards && relatedMeditationsToCards(cards))
    } catch {
      return relatedAnswer(null)
    }
  })
}
