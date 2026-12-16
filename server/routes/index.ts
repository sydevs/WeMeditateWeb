/**
 * Every route the Worker answers ahead of Vike, one folder each at the path it serves, with its
 * test and anything only it reads beside it and a `_` file shared by the routes around it.
 * `tests/guards/route-files.test.ts` holds the tree and this list to each other.
 *
 * These routes run inside the `contextStorage()` middleware, registered first in `+server.ts`, so
 * `getSahajCloudContext()` resolves the API key normally. They win over the page catch-all by
 * construction, not by order: Vike's handler sits on `app.notFound()`.
 */

import type { Hono } from 'hono'
import type { SahajCloudEnv } from '@/server/sahajcloud'
import { registerLivePreviewPopulate } from './api/live-preview/populate/route'
import { registerRelatedLectures } from './api/related-lectures/route'
import { registerRelatedMeditations } from './api/related-meditations/route'
import { registerSubmissions } from './api/submissions/route'
import { registerManifest } from './manifest.webmanifest/route'
import { registerOEmbed } from './oembed/route'
import { registerRobots } from './robots.txt/route'
import { registerSitemap } from './sitemap.xml/route'

export function registerRoutes(app: Hono<SahajCloudEnv>): void {
  registerLivePreviewPopulate(app)
  registerSubmissions(app)
  registerRelatedMeditations(app)
  registerRelatedLectures(app)
  registerRobots(app)
  registerSitemap(app)
  registerManifest(app)
  registerOEmbed(app)
}
