import { fireEvent, screen } from '@testing-library/react'
import './radix-dom'

/** Opens the named `Select` by keyboard, and hands back its trigger. Needs a jsdom test file. */
export function openSelect(name: string | RegExp) {
  const trigger = screen.getByRole('combobox', { name })

  fireEvent.keyDown(trigger, { key: 'Enter' })

  return trigger
}

/** Opens the named `Select` and picks an option from it. */
export function pickOption(name: string | RegExp, option: string) {
  openSelect(name)
  fireEvent.keyDown(screen.getByRole('option', { name: option }), { key: 'Enter' })
}
