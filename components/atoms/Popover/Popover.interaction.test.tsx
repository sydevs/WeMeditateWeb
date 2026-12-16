// @vitest-environment jsdom
import { describe, it, expect } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { axeViolations } from '@/tests/_helpers/axe'
import { openPanel } from '@/tests/_helpers/popover'
import { Button } from '@/components/atoms/Button'
import { Popover } from './Popover'

const mount = () =>
  render(
    <Popover>
      <Popover.Trigger>
        <Button>Settings</Button>
      </Popover.Trigger>
      <Popover.Content aria-label="Display settings">
        <label>
          Brightness
          <input type="range" />
        </label>
      </Popover.Content>
    </Popover>,
  )

describe('Popover', () => {
  it("puts the popup state on the caller's own control, with no second button around it", () => {
    mount()

    // A wrapper carrying `role="button"` was axe `nested-interactive` and a
    // second tab stop (#278).
    expect(screen.getAllByRole('button')).toHaveLength(1)
    expect(screen.getByRole('button').getAttribute('aria-expanded')).toBe('false')
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('opens a named dialog, and moves focus into it', async () => {
    mount()

    const { trigger, panel } = openPanel('Settings')

    expect(trigger.getAttribute('aria-haspopup')).toBe('dialog')
    expect(screen.getByRole('dialog', { name: 'Display settings' })).toBe(panel)
    expect(document.activeElement).toBe(screen.getByRole('slider', { name: 'Brightness' }))
    expect(await axeViolations()).toEqual([])
  })

  it('closes on Escape', () => {
    mount()

    const { trigger, panel } = openPanel('Settings')

    fireEvent.keyDown(panel, { key: 'Escape' })

    expect(screen.queryByRole('dialog')).toBeNull()
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
  })
})
