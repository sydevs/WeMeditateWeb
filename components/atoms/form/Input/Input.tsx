import { ComponentProps } from 'react'

export interface InputProps extends ComponentProps<'input'> {
  /**
   * Validation state
   * @default 'default'
   */
  state?: 'default' | 'error' | 'success'

  /**
   * Visual variant
   * @default 'default'
   */
  variant?: 'default' | 'minimal'
}

/**
 * Input component for text entry.
 *
 * Provides consistent styling with validation states.
 * Supports all native input types and attributes.
 * Defaults to full width. Constrain width with max-w-* classes or a parent container.
 *
 * @example
 * <Input type="text" placeholder="Enter your name" />
 * <Input type="email" state="error" />
 * <Input type="password" state="success" />
 * <Input type="search" placeholder="Search..." className="max-w-sm" />
 */
export function Input({
  state = 'default',
  variant = 'default',
  className = '',
  type,
  ref,
  ...props
}: InputProps) {
  const baseStyles =
    'px-3 py-3 font-sans text-base placeholder:text-gray-500 transition-colors duration-200 focus:outline-none disabled:opacity-60 disabled:cursor-not-allowed'

  const variantStyles = {
    default: 'border bg-white',
    minimal: 'border-0 border-b-2 bg-transparent',
  }

  const stateStyles = {
    default: 'text-gray-900 border-gray-300 hover:border-gray-400 focus:border-teal-500',
    error: 'text-error border-error hover:border-error-dark focus:border-error',
    success: 'text-gray-900 border-success hover:border-success focus:border-success',
  }

  return (
    <input
      ref={ref}
      aria-invalid={state === 'error'}
      className={`${baseStyles} ${variantStyles[variant]} ${stateStyles[state]} w-full ${className}`}
      type={type}
      {...props}
    />
  )
}
