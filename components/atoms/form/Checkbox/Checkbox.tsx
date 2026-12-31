import type { ComponentProps, ReactNode } from 'react'
import { OptionalMark, useField, useFieldControl } from '@/components/atoms/form/field-context'
import type { FieldStateProps } from '@/components/atoms/props'

export type CheckboxProps = Omit<ComponentProps<'input'>, 'type'> &
  FieldStateProps & {
    /** The label, beside the box. Without one, pass an `aria-label`. */
    children?: ReactNode
  }

/**
 * A native checkbox that labels itself, for a yes or no sent with a form. Inside an `InputField`
 * with no label of its own it takes its id, description and error state from the field, and says
 * so when its answer is optional.
 */
export function Checkbox({
  children,
  invalid: ownInvalid,
  className = '',
  ref,
  ...props
}: CheckboxProps) {
  const { optional } = useField()
  const { invalid, ...wiring } = useFieldControl({ ...props, invalid: ownInvalid })
  const box = (
    <input
      ref={ref}
      aria-invalid={invalid || undefined}
      className={`size-4 shrink-0 cursor-pointer accent-teal focus-ring disabled:cursor-not-allowed disabled:opacity-60 ${className}`}
      type="checkbox"
      {...props}
      {...wiring}
    />
  )

  if (!children) return box

  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-inline text-small text-strong">
      {box}
      <span>
        {children}
        {optional && <OptionalMark />}
      </span>
    </label>
  )
}
