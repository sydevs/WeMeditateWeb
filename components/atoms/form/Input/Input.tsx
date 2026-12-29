import type { ComponentProps } from 'react'
import { useFieldControl } from '@/components/atoms/form/field-context'
import { fieldChrome } from '@/components/atoms/form/field-chrome'
import type { FieldStateProps } from '@/components/atoms/props'

export type InputProps = ComponentProps<'input'> & FieldStateProps

/**
 * A native one-line text input. Inside an `InputField` it takes its id, description and error
 * state from the field. It fills its container; constrain it with a `max-w-*`. For several lines
 * use `Textarea`, and for one of a list of choices `Select`.
 */
export function Input({ invalid: ownInvalid, className, ref, ...props }: InputProps) {
  const { invalid, ...wiring } = useFieldControl({ ...props, invalid: ownInvalid })

  return (
    <input
      ref={ref}
      aria-invalid={invalid || undefined}
      className={fieldChrome({ invalid, className })}
      {...props}
      {...wiring}
    />
  )
}
