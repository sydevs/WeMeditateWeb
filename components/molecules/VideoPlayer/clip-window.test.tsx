// @vitest-environment jsdom
/**
 * What a clip player's control bar announces.
 *
 * The three controls the clip window puts in the skin's own time row are the only ones in the
 * player this repo labels, and a label that fails to resolve is read aloud as its key rather
 * than silently dropped — so nothing visible changes and nothing else fails (#324).
 *
 * The player mounts here rather than server-rendering: `index.tsx` wraps it in `ClientOnly`, so
 * an SSR string carries the poster and no control at all.
 */

import { describe, it, expect } from 'vitest'
import { act } from 'react'
import { render } from '@testing-library/react'
import { I18nProvider } from '@videojs/react/i18n'
import { VideoPlayer as VideoJsPlayer, VideoSkin } from '@videojs/react/video'
import { ClipTimeline } from './clip-window'
import { LOCALES } from '@/lib/i18n/locales'

/** A dotted i18n key, which is what an unresolved label announces. */
const I18N_KEY = /^[a-z]+(\.[a-z]+)+$/i

/**
 * A clip player, drawn and settled.
 *
 * Video.js loads a locale as a lazy chunk, so the labels under test arrive after the first
 * paint; the flush is what the assertions read.
 */
async function clipPlayer(locale: string): Promise<HTMLElement> {
  const { container } = render(
    <I18nProvider locale={locale}>
      <VideoJsPlayer>
        {/* The attribute `VideoPlayer.tsx` sets for a clip. `skin-overrides.css` drops the
            skin's own three time controls through it. */}
        <VideoSkin data-wm-clip="">
          <ClipTimeline window={{ start: 5, end: 15 }} />
        </VideoSkin>
      </VideoJsPlayer>
    </I18nProvider>,
  )

  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 300))
  })

  return container
}

/**
 * What each of the clip window's own three controls announces, in the order the row lays them
 * out. A control is named by itself or by the descendant carrying its role — the slider's name
 * sits on its thumb.
 */
function clipControlLabels(container: HTMLElement): string[] {
  const row = container.querySelector('.video-time-slider-group')

  return [...(row?.querySelectorAll(':scope > [data-wm-clip]') ?? [])].map(
    (control) =>
      control.getAttribute('aria-label') ??
      control.querySelector('[aria-label]')?.getAttribute('aria-label') ??
      '',
  )
}

describe('a clip player labels its three time controls', () => {
  it('announces each one in English, where Video.js ships no locale pack', async () => {
    // English is the case the bare keys hid behind: there is no `en` pack to load, so these
    // three words come from the descriptors the library exports beside each key.
    expect(clipControlLabels(await clipPlayer('en'))).toEqual(['Current time', 'Seek', 'Duration'])
  })

  it('announces each one in the visitor language, where it does', async () => {
    expect(clipControlLabels(await clipPlayer('ru'))).toEqual([
      'Текущее время',
      'Перемотка',
      'Продолжительность',
    ])
  })

  // Every site locale, not the launch ten: four of them have no Video.js pack at all — `en`,
  // `en-AU`, `hy` and `kn` — and one added upstream must not reintroduce the defect. The scan
  // takes the whole skin, so it covers the packaged controls beside ours.
  it.each(LOCALES)('names every control in %s with words, not a key', async (locale) => {
    const container = await clipPlayer(locale)
    const labels = [...container.querySelectorAll('[aria-label]')].map(
      (node) => node.getAttribute('aria-label') ?? '',
    )

    expect(clipControlLabels(container)).toHaveLength(3)
    expect(labels.filter((label) => I18N_KEY.test(label))).toEqual([])
  })
})
