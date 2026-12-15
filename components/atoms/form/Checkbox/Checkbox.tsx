import type { ComponentProps, ReactNode } from 'react'

export interface CheckboxProps extends Omit<ComponentProps<'input'>, 'type'> {
  isInvalid?: boolean

  /** The label, beside the box. Without one, pass an `aria-label`. */
  children?: ReactNode
}

/** A native checkbox that labels itself. */
export function Checkbox({ isInvalid, children, className = '', ref, ...props }: CheckboxProps) {
  const box = (
    <input
      ref={ref}
      aria-invalid={isInvalid || undefined}
      className={`size-4 shrink-0 cursor-pointer accent-teal-600 focus-ring disabled:cursor-not-allowed disabled:opacity-60 ${className}`}
      type="checkbox"
      {...props}
    />
  )

  if (!children) return box

  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm text-gray-900">
      {box}
      <span>{children}</span>
    </label>
  )
}
