import { Link } from '@/components/atoms/Link'
import { useT } from '@/hooks/useT'
import { MAIN_CONTENT_ID } from '@/lib/a11y/route-announcer'

/**
 * The link a keyboard reaches first on every page, jumping past the menus to the page's own
 * content (WCAG 2.1 2.4.1). It is hidden until it takes focus, then drawn over the chrome. It must
 * be the first child of a layout's root element: a screen reader and a keyboard both reach it in
 * DOM order, which paint order does not change.
 */
export function SkipLink() {
  const t = useT()

  // `fixed`, not `absolute`: the two layouts give it different containing blocks, and
  // `LayoutMap`'s root clips overflow. `z-60` clears the sticky nav at `z-50`, painted later. The
  // focused padding stands in for `touch-target`, whose `min-height` would fight `sr-only`'s 1px
  // box. `text-fg`, not `text-primary`: `teal-600` reads about 3.7:1 on the white band.
  return (
    <Link
      className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-60 focus:rounded-md focus:bg-white focus:px-4 focus:py-3 focus:text-fg focus:shadow-lg"
      href={`#${MAIN_CONTENT_ID}`}
      // Landing on `<main>` is what this control is for, so focus moves here rather than being
      // left to the browser's fragment navigation. `<main>` already carries the `tabIndex={-1}`
      // the route announcer focuses it by.
      onClick={(event) => {
        const main = document.getElementById(MAIN_CONTENT_ID)

        if (!main) return

        event.preventDefault()
        main.focus()
        main.scrollIntoView()
      }}
    >
      {t('common.general.skip_to_main')}
    </Link>
  )
}
