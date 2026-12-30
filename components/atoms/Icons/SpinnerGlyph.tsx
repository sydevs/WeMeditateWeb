import { type IconType } from '@/components/atoms/props'

/**
 * A spinning ring in the text colour around it, as an `IconType`: drawn by `Spinner` inside its
 * live region, and by a control that already says it is busy (a `Button`'s `loading`).
 */
export const SpinnerGlyph: IconType = ({ className = '', ...props }) => (
  <span
    className={`block animate-spin rounded-full border-2 border-current border-t-transparent ${className}`}
    {...props}
  />
)
