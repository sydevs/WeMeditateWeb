// @vitest-environment jsdom
import { act, render, screen } from '@testing-library/react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { useT } from '@/hooks/useT'
import { createT, EN_TRANSLATIONS } from '@/lib/i18n/i18n'

import type { LivePreviewState } from './protocol'
import { readMarks, stripMarks, TRANSLATION_FOCUS_RESULT_MESSAGE } from './translation-preview'
import { keyMarks, overlayForm, TranslationsPreview } from './translations'

const SERVER = 'https://cloud.sydevelopers.com'

const { page } = vi.hoisted(() => ({
  page: { livePreview: null as LivePreviewState | null },
}))

vi.mock('@/hooks/usePageContext', () => ({
  useOptionalPageContext: () => ({
    livePreview: page.livePreview,
    locale: 'en',
    translations: EN_TRANSLATIONS,
  }),
}))

vi.mock('@payloadcms/live-preview', () => ({ ready: vi.fn() }))

beforeEach(() => {
  page.livePreview = { active: true, scope: 'wm-web-translations' }
  vi.stubEnv('PUBLIC__SAHAJCLOUD_URL', SERVER)
})

afterEach(() => {
  vi.unstubAllEnvs()
  vi.restoreAllMocks()
})

describe('the key mark on a translated string', () => {
  const t = createT(EN_TRANSLATIONS, 'en', { postProcess: keyMarks })

  it('names the key the string was declared under, plural forms included', () => {
    expect(readMarks(t('common.general.loading'))).toEqual(['common.general.loading'])
    expect(readMarks(t('article.general.meditating_years', { count: 3 }))).toEqual([
      'article.general.meditating_years',
    ])
    expect(stripMarks(t('article.general.meditating_years', { count: 3 }))).toBe(
      'Meditating for 3 years',
    )
  })

  it('leaves a string only a screen reader speaks as it is', () => {
    expect(t('common.a11y.dismiss')).toBe('Dismiss')
  })
})

describe('the form strings laid over the saved ones', () => {
  it('replaces only what the form holds, and keeps the screen-reader group', () => {
    const merged = overlayForm(EN_TRANSLATIONS, {
      common: { general: { loading: 'Chargement' } },
    })

    expect(merged.common.general.loading).toBe('Chargement')
    expect(merged.common.general.show_more).toBe(EN_TRANSLATIONS.common.general.show_more)
    expect(merged.common.a11y).toBe(EN_TRANSLATIONS.common.a11y)
  })

  it('keeps the saved words under a blank field, and reads only declared tabs', () => {
    const merged = overlayForm(EN_TRANSLATIONS, {
      _status: 'draft',
      common: { general: { loading: ' ', show_more: '' } },
      id: 1,
    }) as Record<string, unknown>

    expect(merged).toEqual(EN_TRANSLATIONS)
    expect(merged).not.toHaveProperty('_status')
  })
})

function Probe() {
  return <p>{useT()('common.general.loading')}</p>
}

const preview = () => (
  <TranslationsPreview>
    <Probe />
  </TranslationsPreview>
)

function post(data: unknown, origin = SERVER) {
  act(() => {
    window.dispatchEvent(new MessageEvent('message', { data, origin }))
  })
}

describe('a wm-web-translations preview session', () => {
  it('renders the server HTML unmarked, so hydration matches', () => {
    expect(readMarks(renderToStaticMarkup(preview()))).toEqual([])
  })

  it('marks every string once the browser has mounted', () => {
    render(preview())

    expect(readMarks(screen.getByText(/Loading/).textContent!)).toEqual(['common.general.loading'])
  })

  it('shows the form’s unsaved words for this locale, and nothing from another origin', () => {
    render(preview())

    const form = (words: string, locale = 'en') => ({
      data: { common: { general: { loading: words } } },
      globalSlug: 'wm-web-translations',
      locale,
      type: 'payload-live-preview',
    })

    post(form('Chargement'))
    post(form('Laden', 'de'))
    post(form('Spoofed'), 'https://evil.example')

    expect(stripMarks(screen.getByRole('paragraph').textContent!)).toBe('Chargement')
  })

  it('answers a focus message to the admin, and no one else', () => {
    const postMessage = vi.spyOn(window, 'postMessage').mockImplementation(() => {})

    render(preview())
    post({ key: 'common.general.loading', type: 'translation-focus' })
    post({ key: 'common.general.loading', type: 'translation-focus' }, 'https://evil.example')

    expect(postMessage.mock.calls).toEqual([
      [{ count: 0, key: 'common.general.loading', type: TRANSLATION_FOCUS_RESULT_MESSAGE }, SERVER],
    ])
  })

  it('opens nothing for a page or a config preview', () => {
    for (const livePreview of [
      { active: true, scope: null },
      { active: true, scope: 'wm-web-config' },
      { active: false, scope: null },
    ] as const) {
      page.livePreview = livePreview

      const { unmount } = render(preview())

      expect(readMarks(screen.getByRole('paragraph').textContent!)).toEqual([])
      unmount()
    }
  })
})
