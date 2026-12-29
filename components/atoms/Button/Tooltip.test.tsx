// @vitest-environment jsdom
/**
 * When a hint opens: mouse hover and keyboard focus, never a touch or a focus handed back by a
 * closing popover (the trap `Tooltip.tsx` documents). jsdom, because the whole property is which
 * event opens it. Radix's own timers are driven with real waits longer than its delay.
 */

import { act } from 'react'
import { describe, it, expect } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import '@/tests/_helpers/radix-dom'
import { Tooltip } from './Tooltip'

const DELAY = 250

const mount = () => {
  render(
    <Tooltip text="Mute">
      <button aria-label="Mute" type="button">
        icon
      </button>
    </Tooltip>,
  )

  return screen.getByRole('button', { name: 'Mute' })
}

const wait = (ms: number) => act(() => new Promise<void>((done) => setTimeout(done, ms)))

const move = (button: HTMLElement, pointerType: string) =>
  act(() => {
    button.dispatchEvent(
      Object.assign(new Event('pointermove', { bubbles: true }), { pointerType, button: 0 }),
    )
  })

describe('Tooltip', () => {
  it('opens after a mouse hovers it', async () => {
    const button = mount()

    move(button, 'mouse')
    await wait(DELAY)

    expect(screen.getByRole('tooltip').textContent).toBe('Mute')
  })

  // The hint repeats the control's name, so as a description too it would be read out twice.
  it('never describes the control it names', async () => {
    const button = mount()

    move(button, 'mouse')
    await wait(DELAY)

    expect(screen.getByRole('tooltip')).toBeTruthy()
    expect(document.querySelectorAll('[aria-describedby]')).toHaveLength(0)
    expect(button.getAttribute('aria-label')).toBe('Mute')
  })

  it("still runs the control's own handlers beside the hint's", async () => {
    let clicks = 0

    render(
      <Tooltip text="Mute">
        <button aria-label="Mute" type="button" onClick={() => clicks++}>
          icon
        </button>
      </Tooltip>,
    )
    fireEvent.click(screen.getByRole('button', { name: 'Mute' }))

    expect(clicks).toBe(1)
  })

  it('never opens from a touch', async () => {
    const button = mount()

    move(button, 'touch')
    await wait(DELAY)

    expect(screen.queryByRole('tooltip')).toBeNull()
  })

  it('opens on a focus that follows a key press', async () => {
    const button = mount()

    fireEvent.keyDown(document.body, { key: 'Tab' })
    act(() => button.focus())
    await wait(50)

    expect(screen.getByRole('tooltip').textContent).toBe('Mute')
  })

  it('stays shut when focus is handed back without a key press, as a closing popover does', async () => {
    const button = mount()

    fireEvent.pointerDown(document.body)
    act(() => button.focus())
    await wait(50)

    expect(screen.queryByRole('tooltip')).toBeNull()
  })
})
