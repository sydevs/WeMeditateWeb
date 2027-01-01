/**
 * The lecture embed route keeps Payload's fallback to English and never redirects: it is framed on
 * other sites, which chose the locale.
 *
 * No `+` prefix on the filename: Vike loads every `+`-prefixed file under `pages/` as a config
 * file. See docs/rules/testing.md.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest'
import type { PageContextServer } from 'vike/types'

const getLecture = vi.fn()

vi.mock('@/server/sahajcloud', () => ({
  getLecture: (...args: unknown[]) => getLecture(...args),
}))
vi.mock('@/server/live-preview', () => ({
  loadLivePreview: async () => ({ active: false, scope: null, token: null }),
  previewArgs: () => ({ preview: false }),
}))

const { data } = await import('./+data')

beforeEach(() => {
  getLecture.mockReset().mockResolvedValue({ id: 5, type: 'full', title: null })
})

describe('the lecture embed route', () => {
  it('renders a lecture with no title in the locale, reading it with Payload’s fallback on', async () => {
    const pageContext = { locale: 'de', routeParams: { id: '5' } } as unknown as PageContextServer

    await expect(data(pageContext)).resolves.toMatchObject({ lecture: { id: 5 } })
    expect(getLecture.mock.calls[0][0].locale).toBe('de')
    expect(getLecture.mock.calls[0][0].fallbackLocale).toBeUndefined()
  })
})
