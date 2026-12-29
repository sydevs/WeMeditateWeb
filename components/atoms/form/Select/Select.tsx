import type { Ref } from 'react'
import * as RadixSelect from '@radix-ui/react-select'
import { ChevronDown } from 'lucide-react'
import { fieldChrome } from '@/components/atoms/form/field-chrome'
import { useFieldControl } from '@/components/atoms/form/field-context'
import type {
  ChoiceOption,
  FieldAriaProps,
  FieldStateProps,
  ValueProps,
} from '@/components/atoms/props'

export type SelectProps = {
  /** The choices, in order. ⚠ Never an empty value: Radix throws on one, as "nothing chosen". */
  options: ChoiceOption[]
  /** What the trigger says while nothing is chosen. */
  placeholder?: string
} & ValueProps<string> &
  FieldStateProps &
  FieldAriaProps & {
    className?: string
    /** Lands on the trigger: a form library moves focus to an invalid field through it. */
    ref?: Ref<HTMLButtonElement>
  }

/**
 * A dropdown for one of a list of choices, on Radix. An empty `value` chooses nothing and shows
 * the placeholder. Inside an `InputField` it takes its id, description and error state from the
 * field; pair it with react-hook-form's `Controller`. For free text use `Input`.
 */
export function Select({
  options,
  placeholder,
  value,
  defaultValue,
  onChange,
  onBlur,
  disabled,
  invalid: ownInvalid,
  id: ownId,
  name,
  'aria-label': ariaLabel,
  'aria-labelledby': labelledBy,
  'aria-describedby': ownDescribedBy,
  'aria-required': ownRequired,
  className,
  ref,
}: SelectProps) {
  const {
    id,
    invalid,
    'aria-describedby': describedBy,
    'aria-required': required,
  } = useFieldControl({
    id: ownId,
    invalid: ownInvalid,
    'aria-describedby': ownDescribedBy,
    'aria-required': ownRequired,
  })

  return (
    <RadixSelect.Root
      defaultValue={defaultValue}
      disabled={disabled}
      name={name}
      value={value}
      onValueChange={onChange}
    >
      <RadixSelect.Trigger
        ref={ref}
        aria-describedby={describedBy}
        aria-invalid={invalid || undefined}
        aria-label={ariaLabel}
        aria-labelledby={labelledBy}
        aria-required={required}
        className={fieldChrome({ invalid, trigger: true, className })}
        id={id}
        onBlur={onBlur}
      >
        {/* `RadixSelect.Value` drops a `className`, so the truncation sits on a wrapper. */}
        <span className="min-w-0 truncate">
          <RadixSelect.Value placeholder={placeholder} />
        </span>
        <ChevronDown className="size-4 shrink-0 text-gray-700" />
      </RadixSelect.Trigger>

      <RadixSelect.Portal>
        <RadixSelect.Content
          className="z-50 flex max-h-72 w-(--radix-select-trigger-width) flex-col overflow-hidden rounded-lg border border-gray-200 bg-white shadow-xl"
          collisionPadding={8}
          position="popper"
          sideOffset={4}
        >
          <RadixSelect.Viewport className="min-h-0 flex-1 overflow-y-auto p-1">
            {options.map((option) => (
              <RadixSelect.Item
                key={option.value}
                className="flex min-h-11 cursor-pointer items-center rounded-md px-3 py-2 text-base text-gray-900 outline-none select-none data-[highlighted]:bg-teal-50 data-[state=checked]:font-semibold"
                value={option.value}
              >
                <RadixSelect.ItemText>{option.label}</RadixSelect.ItemText>
              </RadixSelect.Item>
            ))}
          </RadixSelect.Viewport>
        </RadixSelect.Content>
      </RadixSelect.Portal>
    </RadixSelect.Root>
  )
}
