import { Link } from '@/components/atoms'

export interface TableOfContentsProps {
  /** Optional heading shown above the list (for example "In this article"). */
  title?: string
  /** The entries, in document order; `id` is the heading id each one links to. */
  entries: { id: string; text: string }[]
}

/**
 * The `table-of-contents` block as plain anchor links to the page's headings,
 * unstyled until the redesign (#403). The ids are resolved by the converter, so
 * two entries that slugify alike still link to their own heading.
 */
export function TableOfContents({ title, entries }: TableOfContentsProps) {
  if (entries.length === 0) {
    return null
  }

  return (
    <nav aria-label={title}>
      {title && <p>{title}</p>}
      <ul role="list">
        {entries.map((entry, index) => (
          // An old entry and a new one can resolve to the same id, so the index joins the key.
          // eslint-disable-next-line @eslint-react/no-array-index-key -- see above
          <li key={`${entry.id}-${index}`}>
            <Link href={`#${entry.id}`} variant="unstyled">
              {entry.text}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  )
}
