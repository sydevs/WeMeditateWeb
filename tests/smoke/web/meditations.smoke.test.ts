/**
 * Smoke specs for the meditation routes, against the deployed Cloudflare preview. The id comes
 * from production SahajCloud where the SAHAJCLOUD_API_KEY secret is set, else from the homepage
 * links, and the spec skips cleanly where none is discoverable rather than failing. It verifies
 * only that the server renders the page: playback is client-side, out of scope here (#26).
 */
import { describe, it, expect } from 'vitest'
import {
  fetchPage,
  expectRenders,
  expectChrome,
  expectNoChrome,
  internalLinks,
  discoverFromSahajCloud,
} from '@/tests/smoke/_helpers/preview'

async function discoverMeditationId(): Promise<string | null> {
  const samples = await discoverFromSahajCloud()

  if (samples?.meditationId) return samples.meditationId

  const home = await fetchPage('/')

  for (const link of internalLinks(home.html)) {
    const id = link.match(/^\/meditations\/([^/]+)$/)?.[1]

    if (id) return id
  }

  return null
}

describe('preview meditations', () => {
  it('renders the full meditation page (with chrome) and the bare embed', async (ctx) => {
    const id = await discoverMeditationId()

    ctx.skip(
      !id,
      'no discoverable meditation; set the SAHAJCLOUD_API_KEY secret for deterministic discovery',
    )

    const full = await fetchPage(`/meditations/${id}`)

    expectRenders(full, `/meditations/${id}`)
    expectChrome(full, `/meditations/${id}`)

    const embed = await fetchPage(`/meditations/${id}/embed`)

    expectRenders(embed, `/meditations/${id}/embed`)
    expectNoChrome(embed, `/meditations/${id}/embed`)
  })

  it('serves neither page under a prefix that is not a locale', async (ctx) => {
    const id = await discoverMeditationId()

    ctx.skip(
      !id,
      'no discoverable meditation; set the SAHAJCLOUD_API_KEY secret for deterministic discovery',
    )

    // "zz" is no SahajCloud locale, so `+onBeforeRoute` leaves it on the path
    // and no route may take what is under it: a 200 here is a second address
    // of the page above.
    for (const path of [`/zz/meditations/${id}`, `/zz/meditations/${id}/embed`]) {
      expect((await fetchPage(path)).status, `${path} should 404`).toBe(404)
    }
  })
})
