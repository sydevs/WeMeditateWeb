import type { ReactNode } from 'react'
import { useT } from '@/hooks/useT'

/** What a field hands its control. Spread it onto any form atom. */
export interface FieldControlProps {
  id: string
  /** The help or the error, whichever shows. */
  'aria-describedby'?: string
  'aria-required'?: true
  isInvalid: boolean
}

export interface FormFieldProps {
  /** The control's id, and the root of the help and error ids. */
  htmlFor: string

  /** Omit it for a control that labels itself, such as a checkbox. */
  label?: ReactNode

  /**
   * Adds "(optional)" to the label. Without it the control is `aria-required`,
   * so the form's own validation must refuse an empty answer.
   */
  optional?: boolean

  /** Supporting copy. An error replaces it while one shows. */
  help?: ReactNode

  error?: ReactNode

  /** Renders the control from the wiring it is handed. */
  children: (control: FieldControlProps) => ReactNode
}

/** A label with its "(optional)" mark, for a field or a control that labels itself. */
export function FieldLabel({ children, optional }: { children: ReactNode; optional?: boolean }) {
  const t = useT()

  return (
    <>
      {children}
      {optional && (
        <span className="font-normal text-gray-700"> {t('forms.general.optional')}</span>
      )}
    </>
  )
}

/**
 * A label, a control, and its help or error, wired together.
 *
 * @example
 * <FormField error={error} htmlFor="email" label="Email">
 *   {(control) => <Input {...control} type="email" />}
 * </FormField>
 */
export function FormField({ htmlFor, label, optional, help, error, children }: FormFieldProps) {
  const helpId = help && !error ? `${htmlFor}-help` : undefined
  const errorId = error ? `${htmlFor}-error` : undefined

  return (
    <div>
      {label && (
        <label className="mb-1 block text-sm font-medium text-gray-900" htmlFor={htmlFor}>
          <FieldLabel optional={optional}>{label}</FieldLabel>
        </label>
      )}

      {children({
        id: htmlFor,
        'aria-describedby': errorId ?? helpId,
        'aria-required': optional ? undefined : true,
        isInvalid: Boolean(error),
      })}

      {helpId && (
        <p className="mt-1 text-sm text-gray-700" id={helpId}>
          {help}
        </p>
      )}

      {errorId && (
        <p className="mt-1 text-sm text-error" id={errorId} role="alert">
          {error}
        </p>
      )}
    </div>
  )
}
