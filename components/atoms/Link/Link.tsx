import type { ComponentProps } from 'react'
import { ChevronRight } from 'lucide-react'
import { controlSurface, TRAILING_GLYPH } from '@/components/atoms/Button'
import { Glyph } from '@/components/atoms/Icons'
import type { ColorRole, ControlVariant } from '@/components/atoms/props'
import { useLocale, useOptionalPageContext } from '@/hooks/usePageContext'
import { useT } from '@/hooks/useT'
import { DEFAULT_LOCALE } from '@/lib/i18n/locales'
import { isSafeLinkHref, localeHref } from '@/lib/urls/urls'
import type { Locale, WebConfig } from '@/types/sahajcloud'

interface LinkProps extends Omit<ComponentProps<'a'>, 'color' | 'href' | 'target'> {
  /** Where it goes. A path on this site is prefixed with the locale automatically. */
  href: string

  /** The locale its path is prefixed with. Left out, the page's own, where the site offers it. */
  locale?: Locale

  /** The palette role that tints it. `neutral` takes the colour of the text around it. */
  color?: ColorRole

  /**
   * Draws it as a `Button` of that look, for a call to action that navigates. `floating` and
   * `link` end in an arrow. Left out, it reads as text.
   */
  variant?: ControlVariant

  /** Its height and padding, as on `Button`, where it has a `variant` to draw. */
  size?: 'sm' | 'md' | 'lg'

  /**
   * Opens it in a new tab, with the security attributes and the screen-reader announcement that
   * go with one. A prop rather than auto-detection, because `Link` cannot read the request's
   * origin — off a request every absolute href would read as foreign — and an editor's own
   * `newTab` field decides for a rich-text link.
   */
  external?: boolean
}

// Surface tokens, so a link on a dark surface lightens without being told. Each colour carries its
// own `transition-colors`, so `neutral` adds nothing: a caller painting a transform hover does not
// have to escape a `transition-property` it never asked for.
const TEXT_COLOR = {
  primary: 'text-brand font-medium hover:text-strong transition-colors duration-200',
  coral: 'text-error font-medium hover:text-strong transition-colors duration-200',
  neutral: '',
}

/**
 * Anything that navigates, an `<a>`. A path on this site is prefixed with the page's locale:
 * English omits the prefix, every other locale adds one, as in `/es/path`. It reads as text
 * unless it is given a `variant`, which draws it as a `Button` of that look. For an action on
 * this page, use `Button`.
 *
 * An href whose scheme is not one {@link isSafeLinkHref} allows renders with no `href` at all, so
 * a `javascript:` value configured upstream cannot run in our origin. This is the gate for every
 * SahajCloud-authored link on the site, because they all converge here.
 */
export function Link({
  href,
  color = 'neutral',
  variant,
  size = 'md',
  locale,
  external = false,
  className = '',
  children,
  'aria-label': ariaLabel,
  ...props
}: LinkProps) {
  // `useLocale` owns the fallback for the component library and a bare unit render, where
  // there is no `pageContext` at all and an href would become `/undefined/x`.
  const pageLocale = useLocale()
  const offered = (useOptionalPageContext()?.data as { settings?: WebConfig } | undefined)?.settings
    ?.availableLocales
  const t = useT()

  // `/{locale}/map` answers in every locale SahajCloud defines, and every other
  // route 404s one the site does not offer (`loadSiteContext`). So from a page
  // in such a locale, a link leaves it for the default rather than lead to a
  // dead end. A route whose data carries no settings keeps the page's locale.
  const linkLocale =
    locale ?? (offered && !offered.includes(pageLocale) ? DEFAULT_LOCALE : pageLocale)

  const safe = isSafeLinkHref(href)

  if (!safe && import.meta.env.DEV) {
    console.warn(`[Link] refused an href whose scheme is not allowed: "${href}"`)
  }

  // A control's surface draws its own focus ring; text takes the ring alone.
  const classes = variant
    ? controlSurface({
        color,
        variant,
        size: variant === 'floating' ? 'lg' : size,
        radius: 'sm',
        className,
      })
    : `focus-ring ${TEXT_COLOR[color]} ${className}`

  // A refused href opens nothing, so it announces nothing and opens no tab.
  const opensNewTab = external && safe
  const externalProps = opensNewTab ? { target: '_blank', rel: 'noopener noreferrer' } : {}

  // An `aria-label` replaces the accessible name outright, so a child the caller cannot see would
  // never be read — an icon link once lost the whole announcement that way (#238). Both cases
  // read the one suffix key after the link's own name: children as an `sr-only` sibling, a label
  // joined on here, the same order a reader hears either way.
  const suffix = opensNewTab ? t('common.a11y.opens_in_new_tab_suffix') : undefined

  // shortcut: only `aria-label` is detected — upgrade when a caller passes `aria-labelledby` or
  // `title`, which would silently lose the warning again.
  const label = suffix && ariaLabel ? `${ariaLabel} ${suffix}` : ariaLabel

  return (
    <a
      aria-label={label}
      className={classes}
      href={safe ? localeHref(linkLocale, href) : undefined}
      {...externalProps}
      {...props}
    >
      {children}
      {variant && TRAILING_GLYPH.includes(variant) && (
        <Glyph className="rtl:-scale-x-100" icon={ChevronRight} />
      )}
      {suffix && !ariaLabel && <span className="sr-only">{suffix}</span>}
    </a>
  )
}
