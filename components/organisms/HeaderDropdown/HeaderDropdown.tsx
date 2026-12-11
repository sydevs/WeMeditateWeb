import { ComponentProps, useState, useEffect } from 'react'
import { Link, Image } from '@/components/atoms'
import { LotusDotsSvg, LogoSvg } from '@/components/atoms/graphics/svgs'
import { useT } from '@/hooks/useT'
import type { Locale } from '@/types/sahajcloud'

export interface HeaderDropdownLink {
  label: string
  href: string
}

export interface HeaderDropdownArticle {
  title: string
  image: string
  imageAlt: string
  href: string
}

export interface HeaderDropdownProps extends ComponentProps<'div'> {
  /** Dropdown section title */
  title: string

  /** Navigation links displayed in the left column */
  links: HeaderDropdownLink[]

  /** Featured articles displayed on the right with thumbnails */
  featuredArticles: HeaderDropdownArticle[]

  /** Locale every link in the panel resolves in. Defaults to the page's. */
  linkLocale?: Locale
}

/**
 * Header dropdown mega nav component with title, navigation links, and featured articles.
 * Features hover overlay on article thumbnails with lotus decoration.
 */
export function HeaderDropdown({
  title,
  links,
  featuredArticles,
  linkLocale,
  className = '',
  ...props
}: HeaderDropdownProps) {
  // Validate and limit to 2 articles
  useEffect(() => {
    if (featuredArticles.length > 2) {
      console.warn(
        `HeaderDropdown: Only 2 featured articles are allowed. Received ${featuredArticles.length}. Extra articles will be truncated.`,
      )
    }
  }, [featuredArticles.length])

  const validArticles = featuredArticles.slice(0, 2)

  return (
    <div
      className={`bg-gray-100 max-w-7xl mx-auto relative px-6 pb-12 overflow-hidden ${className}`}
      {...props}
    >
      {/* Background Logo - scaled 2x, top-left quadrant visible */}
      <div className="absolute -top-16 left-0 lg:-left-1/5 w-[180%] h-[180%] pointer-events-none opacity-70">
        <LogoSvg className="w-full h-full text-white" />
      </div>

      {/* Horizontal divider line */}
      <div className="absolute left-0 right-0 top-20 h-0 border-t border-gray-300" />

      {/* Grid Layout: 3 columns on desktop */}
      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4 relative z-10">
        {/* Column 1: Title and Links */}
        <div className="flex flex-col">
          {/* Title - Fixed Height */}
          <div className="h-20 py-4 flex items-center">
            <h3 className="text-xl font-semibold text-gray-700 line-clamp-2">{title}</h3>
          </div>

          {/* Links Section */}
          <nav aria-label={title} className="py-6">
            <ul className="flex flex-col gap-3">
              {links.map((link, index) => (
                // eslint-disable-next-line @eslint-react/no-array-index-key -- a row of this list holds no state, so reusing one across an editor's reorder costs a prop diff and nothing else
                <li key={index}>
                  <Link
                    className="hover:text-teal-600 transition-colors"
                    href={link.href}
                    locale={linkLocale}
                    size="base"
                    variant="neutral"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>

        {/* Columns 2 & 3: Featured Articles */}
        {validArticles.map((article, index) => (
          <FeaturedArticleColumn
            // eslint-disable-next-line @eslint-react/no-array-index-key -- two fixed article slots, and the slot is what decides the breakpoint class below
            key={index}
            article={article}
            className={index === 0 ? 'hidden md:flex' : 'hidden lg:flex'}
            linkLocale={linkLocale}
          />
        ))}
      </div>
    </div>
  )
}

/** Featured article column with title and thumbnail */
interface FeaturedArticleColumnProps {
  article: HeaderDropdownArticle
  className?: string
  linkLocale?: Locale
}

function FeaturedArticleColumn({
  article,
  className = '',
  linkLocale,
}: FeaturedArticleColumnProps) {
  const t = useT()
  const [isHovered, setIsHovered] = useState(false)

  return (
    <div className={`flex flex-col ${className}`}>
      {/* Article Title - Fixed Height */}
      <div className="h-20 py-4 flex items-center">
        <Link
          className="hover:text-teal-600 transition-colors line-clamp-3 text-sm"
          href={article.href}
          locale={linkLocale}
          variant="neutral"
        >
          {article.title}
        </Link>
      </div>

      {/* Article Thumbnail with Hover Overlay */}
      <div>
        <Link
          className="relative block aspect-square overflow-hidden"
          href={article.href}
          locale={linkLocale}
          variant="unstyled"
          onMouseEnter={() => setIsHovered(true)}
          onMouseLeave={() => setIsHovered(false)}
        >
          <Image
            alt={article.imageAlt}
            aspectRatio="square"
            className="w-full h-full"
            objectFit="cover"
            // A column of the `max-w-7xl px-6` grid: three from `lg`, where it
            // is exactly 400px, two below that. The two-column width has to be
            // the expression, not its 480px maximum — that maximum holds only
            // at the top of the band and fetches 800 where 400 does.
            sizes="(min-width: 1024px) 400px, calc(50vw - 32px)"
            src={article.image}
          />

          {/* Hover Overlay */}
          <div
            className={`
              absolute inset-0 bg-black/50 flex flex-col items-center justify-center
              transition-opacity duration-300
              ${isHovered ? 'opacity-100' : 'opacity-0'}
            `}
          >
            {/* Centered Text */}
            <p className="text-white text-sm font-light text-center px-8">
              {t('navigation.featured_caption')}
            </p>

            {/* SVG anchored to bottom */}
            <div className="absolute bottom-8">
              <LotusDotsSvg className="w-16 h-4 text-white" />
            </div>
          </div>
        </Link>
      </div>
    </div>
  )
}
