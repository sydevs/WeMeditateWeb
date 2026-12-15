import type { ComponentProps } from 'react'
import { fieldChrome } from '@/components/atoms/form/field-chrome'

export interface TextareaProps extends ComponentProps<'textarea'> {
  isInvalid?: boolean
}

/** A native multi-line field, sized by `rows` and resizable by the visitor. */
export function Textarea({ isInvalid, className, ref, ...props }: TextareaProps) {
  return (
    <textarea
      ref={ref}
      aria-invalid={isInvalid || undefined}
      className={fieldChrome({ isInvalid, multiline: true, className })}
      {...props}
    />
  )
}
