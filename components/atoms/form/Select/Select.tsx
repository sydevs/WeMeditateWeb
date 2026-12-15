import type { ReactNode, Ref } from 'react'
import * as RadixSelect from '@radix-ui/react-select'
import { ChevronDown } from 'lucide-react'
import { fieldChrome } from '@/components/atoms/form/field-chrome'

export interface SelectProps {
  /** The trigger's id, for a `<label htmlFor>` to name it. */
  id?: string
  /** The empty string selects nothing, and shows the placeholder. */
  value?: string
  defaultValue?: string
  onValueChange?: (value: string) => void
  onBlur?: () => void
  disabled?: boolean
  placeholder?: string
  'aria-label'?: string
  'aria-describedby'?: string
  'aria-required'?: boolean
  isInvalid?: boolean
  /** The `SelectItem`s. */
  children: ReactNode
  className?: string
  /** Lands on the trigger: a form library moves focus to an invalid field through it. */
  ref?: Ref<HTMLButtonElement>
}

/**
 * A select built on Radix. Pair it with react-hook-form's `Controller`.
 *
 * @example
 * <Select placeholder="Choose a topic" value={topic} onValueChange={setTopic}>
 *   <SelectItem value="classes">Classes</SelectItem>
 * </Select>
 */
export function Select({
  id,
  value,
  defaultValue,
  onValueChange,
  onBlur,
  disabled,
  placeholder,
  'aria-label': ariaLabel,
  'aria-describedby': describedBy,
  'aria-required': required,
  isInvalid,
  children,
  className,
  ref,
}: SelectProps) {
  return (
    <RadixSelect.Root
      defaultValue={defaultValue}
      disabled={disabled}
      value={value}
      onValueChange={onValueChange}
    >
      <RadixSelect.Trigger
        ref={ref}
        aria-describedby={describedBy}
        aria-invalid={isInvalid || undefined}
        aria-label={ariaLabel}
        aria-required={required}
        className={fieldChrome({ isInvalid, trigger: true, className })}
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
            {children}
          </RadixSelect.Viewport>
        </RadixSelect.Content>
      </RadixSelect.Portal>
    </RadixSelect.Root>
  )
}

export interface SelectItemProps {
  /** ⚠ Never empty: Radix throws on it, because it means "nothing selected". */
  value: string
  children: ReactNode
}

export function SelectItem({ value, children }: SelectItemProps) {
  return (
    <RadixSelect.Item
      className="flex min-h-11 cursor-pointer items-center rounded-md px-3 py-2 text-base text-gray-900 outline-none select-none data-[highlighted]:bg-teal-50 data-[state=checked]:font-semibold"
      value={value}
    >
      <RadixSelect.ItemText>{children}</RadixSelect.ItemText>
    </RadixSelect.Item>
  )
}
