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
import { resolveChoices, resolveMeditationCards } from './user-choices'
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

describe('resolveChoices', () => {
  it('keeps every slot whose meditation is published, and the choice fields a consumer draws', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(meditations([published(105), published(107)]))

    expect(
      await resolveChoices([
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

  it('drops a choice left with no published meditation, in one report naming the unpublished one', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(meditations([]))

    expect(
      await resolveChoices([{ id: 4, type: 'mood', title: 'Calm', morningMeditation: 105 }]),
    ).toEqual([])
    expect(Sentry.captureMessage).toHaveBeenCalledTimes(1)
    expect(vi.mocked(Sentry.captureMessage).mock.calls[0][1]).toMatchObject({
      extra: { choiceId: '4', choiceTitle: 'Calm', unpublished: { morning: '105' } },
    })
  })

  it('drops an untitled choice, whose link would have no words', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(meditations([published(105)]))

    expect(await resolveChoices([{ id: 4, title: null, morningMeditation: 105 }])).toEqual([])
    expect(Sentry.captureMessage).toHaveBeenCalledTimes(1)
  })

  it('answers null for a colour and an icon the choice does not carry', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(meditations([published(105)]))

    const [choice] = await resolveChoices([{ id: 4, title: 'Calm', morningMeditation: 105 }])

    expect(choice).toMatchObject({ color: null, iconUrl: null })
  })

  it('renders what the endpoint returns, since SahajCloud bakes the editor filters into it', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(meditations([published(105)]))

    // A block configured for every kind, or for the non-featured choices, lists them: this
    // resolver second-guessing the endpoint would render such a block empty.
    const choices = await resolveChoices([
      { id: 4, type: 'goal', title: 'Sleep better', morningMeditation: 105 },
      { id: 5, type: 'mood', title: 'Calm', isFeatured: false, morningMeditation: 105 },
    ])

    expect(choices.map((choice) => choice.title)).toEqual(['Sleep better', 'Calm'])
  })

  it('reports a choice of any kind that names no meditation', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(meditations([]))

    expect(
      await resolveChoices([
        { id: 4, type: 'mood', title: 'Calm' },
        { id: 5, type: 'duration', title: '5 min' },
      ]),
    ).toEqual([])
    expect(Sentry.captureMessage).toHaveBeenCalledTimes(2)
  })

  it('drops the whole list, once, when the meditations read fails', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(errorResponse(404))

    expect(
      await resolveChoices([
        { id: 4, type: 'mood', title: 'Calm', morningMeditation: 105 },
        { id: 5, type: 'mood', title: 'Still', morningMeditation: 106 },
      ]),
    ).toEqual([])

    // One outage is one event, not one per choice.
    expect(Sentry.captureMessage).toHaveBeenCalledTimes(1)
  })
})

describe('resolveMeditationCards', () => {
  it('reads every slot of every choice in one request, deduped', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(meditations([published(105, 'Feel Calm')]))

    await resolveMeditationCards([
      { id: 25, title: '5 min', morningMeditation: 105 },
      { id: 26, title: '10 min', eveningMeditation: 105 },
    ])

    expect(fetchSpy).toHaveBeenCalledTimes(1)
    expect(decodeURIComponent(String(fetchSpy.mock.calls[0][0]))).toContain('where[id][in][0]=105')
    expect(decodeURIComponent(String(fetchSpy.mock.calls[0][0]))).not.toContain('[in][1]')
  })

  it('tags a meditation with every choice that names it, once each', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(meditations([published(44, 'Feel Calm')]))

    const cards = await resolveMeditationCards([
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

    const cards = await resolveMeditationCards([
      { id: 25, title: '5 min', morningMeditation: 105, eveningMeditation: 106 },
    ])

    expect(cards.map((card) => card.title)).toEqual(['Feel Calm'])
    expect(Sentry.captureMessage).toHaveBeenCalledTimes(1)
  })

  it('skips a choice with no title', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(meditations([published(105)]))

    expect(
      await resolveMeditationCards([
        { id: 26, title: '', morningMeditation: 105 },
        { id: 27, morningMeditation: 105 },
      ]),
    ).toEqual([])
  })

  it('drops the whole list, once, when the meditations read fails', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(errorResponse(404))

    expect(
      await resolveMeditationCards([{ id: 25, title: '5 min', morningMeditation: 105 }]),
    ).toEqual([])
    expect(Sentry.captureMessage).toHaveBeenCalledTimes(1)
  })
})
