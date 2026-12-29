import { SpinnerGlyph } from '@/components/atoms/Icons'
import { useT } from '@/hooks/useT'

export interface SpinnerProps {
  /** What is loading, for a screen reader. Left out, it says a translated "Loading". */
  label?: string
  /** The ring's width and height. */
  size?: 'sm' | 'md' | 'lg'
}

const SIZES = { sm: 'size-4', md: 'size-6', lg: 'size-8' }

/**
 * A loading ring in the text colour around it, with a polite live region that tells a screen
 * reader what is loading. Use it for a wait of unknown length. Inside a `Button`, set its
 * `loading` instead, which already says the control is busy.
 */
export function Spinner({ size = 'md', label }: SpinnerProps) {
  const t = useT()

  return (
    <div aria-live="polite" className="inline-block" role="status">
      <SpinnerGlyph aria-hidden className={SIZES[size]} />
      <span className="sr-only">{label ?? t('common.general.loading')}</span>
    </div>
  )
}
