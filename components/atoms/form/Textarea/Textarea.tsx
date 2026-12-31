import type { ComponentProps } from 'react'
import { useFieldControl } from '@/components/atoms/form/field-context'
import { fieldChrome } from '@/components/atoms/form/field-chrome'
import type { FieldStateProps } from '@/components/atoms/props'

export type TextareaProps = ComponentProps<'textarea'> & FieldStateProps

/**
 * A native multi-line field, sized by `rows` and resizable by the visitor. Inside an `InputField`
 * it takes its id, description and error state from the field. For one line use `Input`.
 */
export function Textarea({ invalid: ownInvalid, className, ref, ...props }: TextareaProps) {
  const { invalid, ...wiring } = useFieldControl({ ...props, invalid: ownInvalid })

  return (
    <textarea
      ref={ref}
      aria-invalid={invalid || undefined}
      className={fieldChrome({ invalid, multiline: true, className })}
      {...props}
      {...wiring}
    />
  )
}
