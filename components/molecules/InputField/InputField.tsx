import { type ReactNode, useId } from 'react'
import { FieldContext, type FieldContextValue, OptionalMark } from '@/components/atoms'

export type InputFieldProps = {
  /** The question the field asks. Leave it out where the control labels itself, as a `Checkbox` does. */
  label?: string
  /** What is wrong with the answer. */
  error?: string
  /** The input the field wires: a form atom. */
  children: ReactNode
  /**
   * Marks the answer as needed. A field without it says "(optional)".
   * ⚠ The form's own validation must agree, or the field tells the visitor something false.
   */
  required?: boolean
  /** The control's `name`: keys its id and its error's, which are then stable. */
  name?: string
}

/**
 * A label, an input, and its error, wired together. Wrap every form atom in one and pass
 * the atom no `id`, `invalid` or `aria-*`: it reads them from the field.
 *
 * @example
 * <InputField error={error} label="Email" name="email" required>
 *   <Input type="email" />
 * </InputField>
 */
export function InputField({ label, error, children, required = false, name }: InputFieldProps) {
  const generatedId = useId()
  const id = name ?? generatedId
  const errorId = error ? `${id}-error` : undefined
  const wiring: FieldContextValue = {
    id,
    describedBy: errorId,
    invalid: Boolean(error),
    required,
    optional: !required && !label,
  }

  return (
    <FieldContext value={wiring}>
      <div>
        {label && (
          <label className="mb-1 block text-sm font-medium text-gray-900" htmlFor={id}>
            {label}
            {!required && <OptionalMark />}
          </label>
        )}

        {children}

        {errorId && (
          <p className="mt-1 text-sm text-error" id={errorId} role="alert">
            {error}
          </p>
        )}
      </div>
    </FieldContext>
  )
}
