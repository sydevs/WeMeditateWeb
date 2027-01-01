import type { ReactNode } from 'react'

/** The surfaces a component can sit on, as Storybook's own backgrounds menu offers them. */
export const SURFACES = {
  light: { name: 'Light surface', value: '#ffffff' },
  // ⚠ Restates `--teal`, the lightest background `.surface-dark` is measured on, because a
  // backgrounds entry cannot read a CSS custom property. `layouts/tailwind.test.ts` keeps them equal.
  dark: { name: 'Dark surface', value: '#1e6c71' },
} as const

interface StorySurfaceProps {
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
      className={`text-strong ${dark ? 'surface-dark' : 'surface-light'} ${panel ? 'w-96 max-w-full' : ''}`}
    >
      {children}
    </div>
  )
}
