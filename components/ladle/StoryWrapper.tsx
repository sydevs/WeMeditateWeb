import type { ReactNode } from 'react'

export interface StoryWrapperProps {
  /** Story content to wrap */
  children: ReactNode
}

/**
 * The outer wrapper every story renders, holding the spacing and layout each one shares.
 */
export function StoryWrapper({ children }: StoryWrapperProps) {
  return <div className="flex flex-col gap-8 p-2">{children}</div>
}
