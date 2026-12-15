import { useT } from '@/hooks/useT'

export interface SpinnerProps {
  /** @default 'md' */
  size?: 'sm' | 'md' | 'lg'

  /** What is loading, for a screen reader. Defaults to a translated "Loading". */
  label?: string
}

const SIZES = {
  sm: 'w-4 h-4',
  md: 'w-6 h-6',
  lg: 'w-8 h-8',
}

/** A loading ring, drawn in the text colour around it. */
export function Spinner({ size = 'md', label }: SpinnerProps) {
  const t = useT()
  const resolvedLabel = label ?? t('common.general.loading')

  return (
    <div aria-label={resolvedLabel} aria-live="polite" className="inline-block" role="status">
      <div
        className={`animate-spin rounded-full border-2 border-current border-t-transparent ${SIZES[size]}`}
      />
      <span className="sr-only">{resolvedLabel}</span>
    </div>
  )
}
