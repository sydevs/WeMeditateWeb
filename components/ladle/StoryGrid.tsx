import type { ReactNode } from 'react'

/**
 * StoryGrid component for creating consistent grid layouts in stories.
 * Based on the Button story table pattern.
 */
export interface StoryGridProps {
  children: ReactNode
}

export const StoryGrid = ({ children }: StoryGridProps) => (
  <div className="overflow-x-auto">
    <table className="min-w-full sm:table">{children}</table>
  </div>
)

/**
 * ⚠ The looser padding on a touch screen is the 44px tap floor, not spacing
 * taste: packed tighter, a matrix's demo controls overlap each other's tap areas.
 */
const cellPadding = 'px-2 sm:px-3 py-1.5 sm:py-2 pointer-coarse:px-3 pointer-coarse:py-3'

/** StoryGridHeader component for table headers. */
export interface StoryGridHeaderProps {
  children: ReactNode
}

export const StoryGridHeader = ({ children }: StoryGridHeaderProps) => (
  <thead className="hidden sm:table-header-group">{children}</thead>
)

/** StoryGridHeaderRow component for header rows. */
export interface StoryGridHeaderRowProps {
  children: ReactNode
}

export const StoryGridHeaderRow = ({ children }: StoryGridHeaderRowProps) => <tr>{children}</tr>

/** StoryGridHeaderCell component for individual header cells. */
export interface StoryGridHeaderCellProps {
  children?: ReactNode
  colSpan?: number
  /** Size variant for header cells */
  size?: 'primary' | 'secondary'
}

export const StoryGridHeaderCell = ({
  children,
  colSpan,
  size = 'primary',
}: StoryGridHeaderCellProps) => {
  const className =
    size === 'primary'
      ? `${cellPadding} text-center text-sm sm:text-base font-semibold text-fg-muted`
      : `${cellPadding} text-center text-xs sm:text-sm font-medium text-fg-muted`

  // The corner above a column of row labels names nothing, and a screen reader
  // announces an empty header cell as a header with no name.
  if (children == null) return <td className={className} colSpan={colSpan} />

  return (
    <th className={className} colSpan={colSpan} scope="col">
      {children}
    </th>
  )
}

/** StoryGridBody component for table body. */
export interface StoryGridBodyProps {
  children: ReactNode
}

export const StoryGridBody = ({ children }: StoryGridBodyProps) => (
  <tbody className="block sm:table-row-group">{children}</tbody>
)

/** StoryGridRow component for body rows. */
export interface StoryGridRowProps {
  children: ReactNode
}

export const StoryGridRow = ({ children }: StoryGridRowProps) => (
  <tr className="block sm:table-row mb-4 sm:mb-0 border-b sm:border-b-0 pb-4 sm:pb-0">
    {children}
  </tr>
)

/** StoryGridCell component for body cells. */
export interface StoryGridCellProps {
  children?: ReactNode
  /** Whether this is a row label cell */
  isLabel?: boolean
}

export const StoryGridCell = ({ children, isLabel = false }: StoryGridCellProps) => {
  const className = isLabel
    ? `block sm:table-cell ${cellPadding} text-xs sm:text-sm font-semibold sm:font-medium text-fg-muted`
    : `block sm:table-cell ${cellPadding} text-start sm:text-center`

  return (
    <td className={className}>
      <div className="sm:flex sm:justify-center">{children}</div>
    </td>
  )
}
