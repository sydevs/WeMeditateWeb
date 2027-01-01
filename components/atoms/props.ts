import type { ComponentType } from 'react'

// The interfaces the atoms share, declared once so a name means one thing everywhere
// (docs/component-rules.md). An atom spreads the ones it has into its own props type.

/**
 * A glyph passed as a component (`icon={Play}`): any Lucide icon. The atom draws it through
 * `Glyph`, at 1em of the glyph's own font size.
 */
export type IconType = ComponentType<{ className?: string; 'aria-hidden'?: boolean }>

/**
 * The colours a control or a link can take. `coral`, the design's own name, marks an error or a
 * destructive action.
 */
export type ColorRole = 'primary' | 'coral' | 'neutral'

/**
 * How much surface a control draws, on a `Button` and on a `Link` drawn as one. The names are
 * SahajAtlasWeb's, so the set stays whole where this site draws only some of it.
 */
export type ControlVariant = 'solid' | 'flat' | 'bordered' | 'floating' | 'ghost' | 'link'

/** An input that reports its value, never an event. Native `Input` and `Textarea` are the DOM's. */
export type ValueProps<T> = {
  /** The parent-owned value. Pair it with `onChange`. */
  value?: T
  /** The starting value of an uncontrolled input. */
  defaultValue?: T
  /** Called with the new value. */
  onChange?: (value: T) => void
  onBlur?: () => void
}

/** The two states every input takes, under one name. */
export type FieldStateProps = {
  disabled?: boolean
  /** Flags a validation error: `aria-invalid`, and the error colours where the input draws a box. */
  invalid?: boolean
}

/** How an input is named and described; inside an `InputField` it takes them from the field. */
export type FieldAriaProps = {
  id?: string
  name?: string
  'aria-label'?: string
  'aria-labelledby'?: string
  'aria-describedby'?: string
  'aria-required'?: boolean
}

/** One choice in a `Select`. */
export type ChoiceOption<T extends string = string> = {
  value: T
  /** What the choice says. */
  label: string
}
