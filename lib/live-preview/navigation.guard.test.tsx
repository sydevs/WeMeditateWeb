// @vitest-environment jsdom
/**
 * What the link guard promises, asserted rather than stated.
 *
 * The hook itself had no cover: `navigation.test.ts` reaches only the pure predicate. Its shape
 * turns on how vike's own client router treats a click, and no pin holds vike's version any more
 * (#467), so the next bump has to fail here rather than in an editor's iframe.
 */
import { render } from '@testing-library/react'
import type { PageContext } from 'vike/types'
import { VikeReactProviderPageContext } from 'vike-react/usePageContext'
import { afterEach, describe, expect, it } from 'vitest'

import { useLivePreviewLinkGuard } from './navigation'
import { type LivePreviewState } from './protocol'

function Guarded() {
  useLivePreviewLinkGuard()

  return (
    <>
      <a data-testid="route" href="/about">
        <span data-testid="inside">about</span>
      </a>
      <a data-testid="hash" href="#heading">
        jump
      </a>
    </>
  )
}

function mount(livePreview: LivePreviewState) {
  return render(
    <VikeReactProviderPageContext pageContext={{ livePreview } as unknown as PageContext}>
      <Guarded />
    </VikeReactProviderPageContext>,
  )
}

/**
 * Dispatch a real, cancellable event and report whether the guard cancelled it.
 *
 * The reader sits on `window` in the capture phase, so it runs after the guard's own listener and
 * survives its `stopPropagation()`; same-target listeners fire in registration order. It also
 * stops the default itself, or jsdom would try to navigate to a fixture's href.
 */
function press(element: Element, type: 'click' | 'auxclick'): boolean {
  let blocked = false
  const read = (event: Event) => {
    blocked = event.defaultPrevented
    event.preventDefault()
  }

  window.addEventListener(type, read, true)
  element.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true }))
  window.removeEventListener(type, read, true)

  return blocked
}

const cleanups: (() => void)[] = []

afterEach(() => {
  cleanups.splice(0).forEach((undo) => undo())
})

const ACTIVE: LivePreviewState = { active: true, scope: null }
const INACTIVE: LivePreviewState = { active: false, scope: null }

describe('useLivePreviewLinkGuard, in an open session', () => {
  it('cancels a left click on a route link, from a child element', () => {
    const { getByTestId } = mount(ACTIVE)

    expect(press(getByTestId('inside'), 'click')).toBe(true)
  })

  it('cancels middle-click, which browsers fire as `auxclick`', () => {
    const { getByTestId } = mount(ACTIVE)

    expect(press(getByTestId('route'), 'auxclick')).toBe(true)
  })

  it('leaves a same-page hash link alone, so a table-of-contents jump still scrolls', () => {
    const { getByTestId } = mount(ACTIVE)

    expect(press(getByTestId('hash'), 'click')).toBe(false)
  })

  /** The reason `stopPropagation()` is there: no document-level handler gets a say. */
  it('keeps a blocked click from reaching a listener on `document`', () => {
    const { getByTestId } = mount(ACTIVE)
    const seen: string[] = []
    const spy = () => seen.push('document')

    document.addEventListener('click', spy)
    cleanups.push(() => document.removeEventListener('click', spy))

    press(getByTestId('route'), 'click')

    expect(seen).toEqual([])
  })
})

describe('useLivePreviewLinkGuard, off preview', () => {
  it('attaches nothing, so an ordinary page navigates', () => {
    const { getByTestId } = mount(INACTIVE)

    expect(press(getByTestId('route'), 'click')).toBe(false)
  })
})
