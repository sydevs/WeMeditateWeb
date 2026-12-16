import { describe, it, expect, vi, beforeEach } from 'vitest'

// Provide SahajCloud config without a request context, and silence Sentry on the degrade paths.
vi.mock('./sahajcloud/context', () => ({
  getSahajCloudContext: () => ({ apiKey: 'test-key', baseURL: 'https://sahajcloud.test' }),
  tryGetContext: () => undefined,
}))
vi.mock('@sentry/cloudflare', () => ({
  captureMessage: vi.fn(),
  captureException: vi.fn(),
  addBreadcrumb: vi.fn(),
}))

import * as Sentry from '@sentry/cloudflare'
import { meditationCardsFromChoices, moodsFromChoices } from './user-choices'
import { forgetReportedWarnings } from './error-utils'

/** The meditations read that both resolvers make. */
const meditations = (docs: unknown[]) =>
  ({ ok: true, status: 200, json: async () => ({ docs }) }) as never

/** A non-OK stub. `clone` is what the SDK's fetch wrapper calls to dump the error body. */
const errorResponse = (status: number) => {
  const response = { ok: false, status, statusText: '', json: async () => ({ errors: [] }) }

  return { ...response, clone: () => response } as never
}

/** One row as the by-id read answers it. A client read returns published documents only, so a
 * draft or a deleted meditation is simply absent from the list a test passes. */
const published = (id: number, title = `Meditation ${id}`) => ({ id, title })

beforeEach(() => {
  vi.restoreAllMocks()
  vi.spyOn(console, 'log').mockImplementation(() => {})
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  vi.spyOn(console, 'error').mockImplementation(() => {})
  forgetReportedWarnings()
  vi.mocked(Sentry.captureMessage).mockClear()
})

describe('moodsFromChoices', () => {
  it('keeps every slot whose meditation is published, and the choice fields a consumer draws', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(meditations([published(105), published(107)]))

    expect(
      await moodsFromChoices([
        {
          id: 4,
          type: 'mood',
          title: 'Calm',
          color: '#0F766E',
          url: 'https://assets.sydevelopers.com/calm.svg',
          morningMeditation: 105,
          afternoonMeditation: 106,
          eveningMeditation: { id: 107 },
        },
      ]),
    ).toEqual([
      {
        id: '4',
        title: 'Calm',
        color: '#0F766E',
        iconUrl: 'https://assets.sydevelopers.com/calm.svg',
        // 106 is not in the published set, so that slot is dropped rather than linked.
        slots: { morning: '/meditations/105', evening: '/meditations/107' },
      },
    ])
  })

  it('offers a night meditation as the evening slot, which the site has no night slot for', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(meditations([published(109, 'Feel Rested')]))

    const [mood] = await moodsFromChoices([
      { id: 4, type: 'mood', title: 'Calm', timings: ['night'], nightMeditation: 109 },
    ])

    expect(mood.slots).toEqual({ evening: '/meditations/109' })
    // It is a fallback, not a replacement: an evening meditation wins its own slot.
    expect(Sentry.captureMessage).not.toHaveBeenCalled()
  })

  it('prefers the evening meditation over the night one', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      meditations([published(108, 'Feel Quiet'), published(109, 'Feel Rested')]),
    )

    const [mood] = await moodsFromChoices([
      { id: 4, type: 'mood', title: 'Calm', eveningMeditation: 108, nightMeditation: 109 },
    ])

    expect(mood.slots).toEqual({ evening: '/meditations/108' })
  })

  it('drops a mood left with no published slot at all', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(meditations([]))

    expect(
      await moodsFromChoices([{ id: 4, type: 'mood', title: 'Calm', morningMeditation: 105 }]),
    ).toEqual([])
  })

  it('refuses a colour that is not hex and an icon no stylesheet can draw', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(meditations([published(105)]))

    const [mood] = await moodsFromChoices([
      {
        id: 4,
        type: 'mood',
        title: 'Calm',
        color: 'teal',
        url: 'javascript:alert(1)',
        morningMeditation: 105,
      },
    ])

    expect(mood).toMatchObject({ color: null, iconUrl: null })
  })

  it('renders what the endpoint returns, since SahajCloud bakes the editor filters into it', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(meditations([published(105)]))

    // A block configured for every kind, or for the non-featured choices, lists them: this
    // resolver second-guessing the endpoint would render such a block empty.
    const moods = await moodsFromChoices([
      { id: 4, type: 'goal', title: 'Sleep better', morningMeditation: 105 },
      { id: 5, type: 'mood', title: 'Calm', isFeatured: false, morningMeditation: 105 },
    ])

    expect(moods.map((mood) => mood.title)).toEqual(['Sleep better', 'Calm'])
  })

  it('reports a mood naming no meditation at any hour, and stays quiet about a goal', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(meditations([]))

    await moodsFromChoices([
      { id: 4, type: 'mood', title: 'Calm' },
      // Only a mood carries time-of-day timings upstream, so this is not a gap.
      { id: 5, type: 'duration', title: '5 min' },
    ])

    expect(Sentry.captureMessage).toHaveBeenCalledTimes(1)
    expect(vi.mocked(Sentry.captureMessage).mock.calls[0][0]).toContain('any time of day')
  })

  it('drops the whole list, once, when the meditations read fails', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(errorResponse(404))

    expect(
      await moodsFromChoices([
        { id: 4, type: 'mood', title: 'Calm', morningMeditation: 105 },
        { id: 5, type: 'mood', title: 'Still', morningMeditation: 106 },
      ]),
    ).toEqual([])

    // One outage is one event, not one per mood.
    expect(Sentry.captureMessage).toHaveBeenCalledTimes(1)
  })
})

describe('meditationCardsFromChoices', () => {
  it('reads every slot of every choice in one request, deduped', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(meditations([published(105, 'Feel Calm')]))

    await meditationCardsFromChoices([
      { id: 25, title: '5 min', morningMeditation: 105 },
      { id: 26, title: '10 min', eveningMeditation: 105 },
    ])

    expect(fetchSpy).toHaveBeenCalledTimes(1)
    expect(decodeURIComponent(String(fetchSpy.mock.calls[0][0]))).toContain('where[id][in][0]=105')
    expect(decodeURIComponent(String(fetchSpy.mock.calls[0][0]))).not.toContain('[in][1]')
  })

  it('tags a meditation with every choice that names it, once each', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(meditations([published(44, 'Feel Calm')]))

    const cards = await meditationCardsFromChoices([
      { id: 25, title: '5 min', morningMeditation: 44 },
      { id: 26, title: '10 min', eveningMeditation: 44, morningMeditation: 44 },
    ])

    expect(cards).toHaveLength(1)
    expect(cards[0].tags).toEqual([
      { id: '25', label: '5 min' },
      { id: '26', label: '10 min' },
    ])
  })

  it('drops a meditation with no public title rather than listing it under the internal label', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      meditations([
        { id: 105, title: 'Feel Calm', label: 'morning-med-5' },
        // `title` is a virtual upstream fallback and can be null; `label` is SahajCloud's
        // internal name, which a visitor must never be shown.
        { id: 106, title: null, label: 'evening-med-10' },
      ]),
    )

    const cards = await meditationCardsFromChoices([
      { id: 25, title: '5 min', morningMeditation: 105, eveningMeditation: 106 },
    ])

    expect(cards.map((card) => card.title)).toEqual(['Feel Calm'])
    expect(Sentry.captureMessage).toHaveBeenCalledTimes(1)
  })

  it('skips a choice with no id or no title', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(meditations([published(105)]))

    expect(
      await meditationCardsFromChoices([
        { title: '', morningMeditation: 105 },
        { id: 27, morningMeditation: 105 },
      ]),
    ).toEqual([])
  })

  it('drops the whole list, once, when the meditations read fails', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(errorResponse(404))

    expect(
      await meditationCardsFromChoices([{ id: 25, title: '5 min', morningMeditation: 105 }]),
    ).toEqual([])
    expect(Sentry.captureMessage).toHaveBeenCalledTimes(1)
  })
})
