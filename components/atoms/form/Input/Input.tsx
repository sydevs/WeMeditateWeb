import type { ComponentProps } from 'react'
import { fieldChrome } from '@/components/atoms/form/field-chrome'

export interface InputProps extends ComponentProps<'input'> {
  isInvalid?: boolean
}

/** A native text input. It fills its container; constrain it with a `max-w-*`. */
export function Input({ isInvalid, className, ref, ...props }: InputProps) {
  return (
    <input
      ref={ref}
      aria-invalid={isInvalid || undefined}
      className={fieldChrome({ isInvalid, className })}
      {...props}
    />
  )
}
