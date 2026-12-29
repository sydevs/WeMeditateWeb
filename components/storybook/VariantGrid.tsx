import type { ReactNode } from 'react'

type Named = string | { name: string }

const nameOf = (item: Named) => (typeof item === 'string' ? item : item.name)

/**
 * ⚠ The looser padding on a touch screen is the 44px tap floor, not spacing
 * taste: packed tighter, a matrix's demo controls overlap each other's tap areas.
 */
const padding = 'px-2 py-1.5 pointer-coarse:px-3 pointer-coarse:py-3 sm:px-3 sm:py-2'
const heading = `${padding} text-center text-sm font-semibold text-fg-muted sm:text-base`

export interface VariantGridProps<Row extends Named, Column extends Named> {
  /** One table row per entry, named by its own text or its `name`. */
  rows: readonly Row[]
  /** One table column per entry, named the same way. */
  columns: readonly Column[]
  /** The example where a row meets a column. */
  children: (row: Row, column: Column) => ReactNode
}

/**
 * The table a `Matrix` story crosses two settings in (docs/STORYBOOK.md). It stacks under `sm`,
 * where the column names are hidden and each row reads top to bottom.
 */
export function VariantGrid<Row extends Named, Column extends Named>({
  rows,
  columns,
  children,
}: VariantGridProps<Row, Column>) {
  return (
    <div className="overflow-x-auto">
      <table className="min-w-full sm:table">
        <thead className="hidden sm:table-header-group">
          <tr>
            {/* A corner names nothing, and an empty `<th>` is announced as a nameless header. */}
            <td className={heading} />
            {columns.map((column) => (
              <th key={nameOf(column)} className={heading} scope="col">
                {nameOf(column)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="block sm:table-row-group">
          {rows.map((row) => (
            <tr
              key={nameOf(row)}
              className="mb-4 block border-b pb-4 sm:mb-0 sm:table-row sm:border-b-0 sm:pb-0"
            >
              <td
                className={`block sm:table-cell ${padding} text-xs font-semibold text-fg-muted sm:text-sm sm:font-medium`}
              >
                {nameOf(row)}
              </td>
              {columns.map((column) => (
                <td
                  key={nameOf(column)}
                  className={`block sm:table-cell ${padding} text-start sm:text-center`}
                >
                  <div className="sm:flex sm:justify-center">{children(row, column)}</div>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
