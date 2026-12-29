import { createContext, use } from 'react'
import type { FieldAriaProps, FieldStateProps } from '@/components/atoms/props'
import { useT } from '@/hooks/useT'

/**
 * What a field hands the input inside it, so no caller spreads wiring onto a control. It lives
 * with the atoms, which read it, so none imports the molecule that provides it.
 */
export type FieldContextValue = {
  /** The control's id, which the field's label points at. */
  id?: string
  /** The id of the error, while one shows. */
  describedBy?: string
  /** Whether the field shows an error. */
  invalid?: boolean
  /** Whether the answer is needed. */
  required?: boolean
  /** The answer may be left out and the field drew no label to say so, so the control's own does. */
  optional?: boolean
}

export const FieldContext = createContext<FieldContextValue | null>(null)

const NONE: FieldContextValue = {}

/** The enclosing field's wiring, or nothing outside one. */
export const useField = (): FieldContextValue => use(FieldContext) ?? NONE

type Explicit = Pick<FieldAriaProps, 'aria-describedby' | 'id'> &
  Pick<FieldStateProps, 'invalid'> & {
    /** A native element's own type, which also takes the strings. */
    'aria-required'?: boolean | 'true' | 'false'
  }

/**
 * A control's wiring: its own props where it has them, else the field's. Spread the result's
 * `id`, `aria-describedby` and `aria-required` on the control, and draw `invalid`.
 */
export function useFieldControl(props: Explicit) {
  const field = useField()

  return {
    id: props.id ?? field.id,
    'aria-describedby': props['aria-describedby'] ?? field.describedBy,
    'aria-required': props['aria-required'] ?? (field.required ? true : undefined),
    invalid: props.invalid ?? field.invalid,
  }
}

/** The mark beside the label of a field whose answer may be left out. */
export function OptionalMark() {
  const t = useT()

  return <span className="font-normal text-gray-700"> {t('forms.general.optional')}</span>
}
