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

const mount = (onClick?: () => void) => {
  render(
    <Tooltip text="Mute">
      <button aria-label="Mute" type="button" onClick={onClick}>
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
  // The hint repeats the control's name, so as a description too it would be read out twice.
  it('opens after a mouse hovers it, and never describes the control it names', async () => {
    const button = mount()

    move(button, 'mouse')
    await wait(DELAY)

    expect(screen.getByRole('tooltip').textContent).toBe('Mute')
    expect(document.querySelectorAll('[aria-describedby]')).toHaveLength(0)
  })

  it("still runs the control's own handlers beside the hint's", () => {
    let clicks = 0

    fireEvent.click(mount(() => clicks++))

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
