import { useT } from '@/hooks/useT'

export interface SpinnerProps {
  /** @default 'md' */
  size?: 'sm' | 'md' | 'lg'

  /** What is loading, for a screen reader. Defaults to a translated "Loading". */
  label?: string

  /** Hides the spinner from a screen reader, inside a control that says it is busy itself. */
  decorative?: boolean
}

const SIZES = {
  sm: 'w-4 h-4',
  md: 'w-6 h-6',
  lg: 'w-8 h-8',
}

/** A loading ring, drawn in the text colour around it. */
export function Spinner({ size = 'md', label, decorative = false }: SpinnerProps) {
  const t = useT()
  const ring = (
    <span
      aria-hidden="true"
      className={`block animate-spin rounded-full border-2 border-current border-t-transparent ${SIZES[size]}`}
    />
  )

  if (decorative) return ring

  return (
    <div aria-live="polite" className="inline-block" role="status">
      {ring}
      <span className="sr-only">{label ?? t('common.general.loading')}</span>
    </div>
  )
}
