import type { ReactNode } from 'react'

/** The surfaces a component can sit on, as Storybook's own backgrounds menu offers them. */
export const SURFACES = {
  light: { name: 'Light surface', value: '#ffffff' },
  // `teal-900`, the ground every dark surface in the app paints (docs/rules/design-system.md).
  dark: { name: 'Dark surface', value: '#1f3a38' },
} as const

export interface StorySurfaceProps {
  children: ReactNode
  /** The dark surface is chosen in the backgrounds menu. */
  dark: boolean
  /** A component that fills its container is shown at a content column's width. */
  panel: boolean
}

/**
 * What the preview wraps every story in: the surface its tokens resolve against, and the frame a
 * full-width component needs. It lives beside the stories, not in `.storybook/`, because
 * Tailwind's `@source` scan stops at `components/`.
 */
export function StorySurface({ children, dark, panel }: StorySurfaceProps) {
  return (
    <div
      className={`text-fg ${dark ? 'surface-dark' : 'surface-light'} ${panel ? 'w-96 max-w-full' : ''}`}
    >
      {children}
    </div>
  )
}
