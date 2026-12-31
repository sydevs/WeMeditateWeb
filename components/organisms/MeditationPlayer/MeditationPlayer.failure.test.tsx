// @vitest-environment jsdom
/**
 * Runs the real audio library: the message is keyed on the library's own words for a failed load,
 * so an upgrade that rewords them must fail here.
 */

import { expect, it, vi } from 'vitest'
import { act, render, screen } from '@testing-library/react'
import { enT } from '@/lib/i18n/i18n'
import { MeditationPlayer } from './MeditationPlayer'

// jsdom plays nothing. Howler asks what the browser can play as it is imported, so this answers
// first, and keeps the element Howler loads the voice into.
const media = vi.hoisted(() => {
  const loaded: HTMLMediaElement[] = []

  HTMLMediaElement.prototype.canPlayType = () => 'probably'
  HTMLMediaElement.prototype.load = function () {
    loaded.push(this)
  }

  return { loaded }
})

it('says the voice did not load, and frees the play button', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  render(
    <MeditationPlayer
      frames={[]}
      track={{
        url: 'https://example.com/voice.mp3',
        title: 'Test',
        credit: '',
        creditURL: '',
        thumbnailURL: '',
        duration: 600,
      }}
    />,
  )
  expect(screen.queryByRole('alert')).toBeNull()

  act(() => {
    media.loaded.find(({ src }) => src.includes('/voice.mp3'))?.dispatchEvent(new Event('error'))
  })

  expect((await screen.findByRole('alert')).textContent).toContain(
    enT('media.general.playback_failed'),
  )
  expect(screen.getByRole('button', { name: 'Play' })).toHaveProperty('disabled', false)
})
