// @vitest-environment jsdom
/**
 * What a clip player's control bar announces.
 *
 * A label that fails to resolve is read aloud as its key rather than dropped, so nothing visible
 * changes and no other test fails (#324).
 *
 * The player mounts, rather than server-rendering: `index.tsx` wraps it in `ClientOnly`, so an
 * SSR string carries the poster and no control at all. It is composed here instead of rendering
 * `VideoPlayer`, whose `HlsJsVideo` wants media APIs jsdom does not have.
 */

import { describe, it, expect } from 'vitest'
import { render, waitFor } from '@testing-library/react'
import { I18nProvider } from '@videojs/react/i18n'
import { seekText } from '@videojs/react/i18n/text/slider'
import { currentText, durationText } from '@videojs/react/i18n/text/time'
import { VideoPlayer as VideoJsPlayer, VideoSkin } from '@videojs/react/video'
import { ClipTimeline } from './clip-window'
import { LOCALES } from '@/lib/i18n/locales'

/** A dotted i18n key, which is what an unresolved label announces. */
const I18N_KEY = /^[a-z0-9_]+(\.[a-z0-9_]+)+$/i

/** What the three controls announce where nothing resolves their keys. */
const ENGLISH = [currentText.text, seekText.text, durationText.text]

/**
 * What each of the clip window's own three controls announces, in the order the row lays them
 * out. A control is named by itself or by the descendant carrying its role — the slider's name
 * sits on its thumb.
 */
function clipControlLabels(container: HTMLElement): string[] {
  // `>` skips the skin root, which carries the attribute too.
  return [...container.querySelectorAll('.video-time-slider-group > [data-wm-clip]')].map(
    (control) =>
      control.getAttribute('aria-label') ??
      control.querySelector('[aria-label]')?.getAttribute('aria-label') ??
      '',
  )
}

/** A clip player, drawn and settled: Video.js loads a locale as a lazy chunk. */
async function clipPlayer(locale: string): Promise<HTMLElement> {
  const { container } = render(
    <I18nProvider locale={locale}>
      <VideoJsPlayer>
        <VideoSkin data-wm-clip="">
          <ClipTimeline window={{ start: 5, end: 15 }} />
        </VideoSkin>
      </VideoJsPlayer>
    </I18nProvider>,
  )

  await waitFor(() => expect(clipControlLabels(container)).toHaveLength(3))

  return container
}

describe('a clip player labels its three time controls', () => {
  // Every site locale, not the launch ten: four resolve no pack at all, and a locale added
  // upstream must not reintroduce the defect. The scan takes the whole skin, so it covers the
  // packaged controls beside ours.
  it.each(LOCALES)('names every control in %s with words, not a key', async (locale) => {
    const container = await clipPlayer(locale)
    const labels = [...container.querySelectorAll('[aria-label]')].map(
      (node) => node.getAttribute('aria-label') ?? '',
    )

    expect(clipControlLabels(container).filter(Boolean)).toHaveLength(3)
    expect(labels.filter((label) => I18N_KEY.test(label))).toEqual([])
  })

  it("falls back to the library's own English where no pack loads", async () => {
    expect(clipControlLabels(await clipPlayer('en'))).toEqual(ENGLISH)
  })

  // Asserted as "not English" rather than against the Russian words, which are upstream's to
  // reword: what this repo owns is that a loaded pack reaches these three controls.
  //
  // The pack arrives on its own path — `useLazyTranslations` awaits a dynamic `import()` — so a
  // mounted control says nothing about whether it has landed. Assert inside `waitFor`, or this
  // races the import and reads the descriptors' English.
  it('reads from the pack where one loads', async () => {
    const container = await clipPlayer('ru')

    await waitFor(() => {
      const labels = clipControlLabels(container)

      expect(labels.filter(Boolean)).toHaveLength(3)
      for (const [index, label] of labels.entries()) {
        expect(label).not.toBe(ENGLISH[index])
      }
    })
  })
})
