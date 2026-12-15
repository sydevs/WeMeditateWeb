import { ComponentProps, useEffect, useMemo, useRef, useState } from 'react'
import { Icon } from '@/components/atoms/Icon'
import { ExclamationCircleIcon } from '@heroicons/react/24/outline'
import {
  type AspectRatio,
  getImageSrcSet,
  getImageURL,
  getVariantName,
} from '@/lib/media/cloudflare-images'
import { useT } from '@/hooks/useT'

export interface ImageProps extends ComponentProps<'img'> {
  /** Image source URL */
  src: string

  /** Alternative text for accessibility */
  alt: string

  /**
   * The length this image is drawn at, as a `sizes` attribute — `48px`, or
   * `(min-width: 1024px) 400px, calc(50vw - 32px)`.
   *
   * Required, because no default can be right: the atom cannot see the box,
   * and the full-width default it used to fall back to fetched 800px into a
   * 48px tile (#146). A `string` here is also what catches the caller that
   * forwards an `undefined` of its own — a lint selector reads the prop's
   * presence, so that spelling passes it (#206).
   */
  sizes: string

  /**
   * Width of the image in pixels. Together with height, this prevents
   * layout shift during loading.
   */
  width?: number

  /**
   * Height of the image in pixels. Together with width, this prevents
   * layout shift during loading.
   */
  height?: number

  /**
   * Aspect ratio for the image container. It also picks the widths a
   * SahajCloud-hosted image is resized to (for example `video` at the
   * default size maps to `width=800`).
   * @default undefined (intrinsic aspect ratio)
   */
  aspectRatio?: AspectRatio

  /**
   * When `aspectRatio` is set, this also crops the layout to a fixed box of
   * that ratio: the `<img>` fills it through `absolute inset-0` and
   * `object-fit`. The aspect ratio still picks an optimized Cloudflare
   * variant and srcset either way. Set `false` to keep the `<img>` in
   * natural document flow, sized by its intrinsic width and height, while
   * still fetching an optimized variant. Feature blocks that render at the
   * image's own ratio use this.
   * @default true
   */
  forceAspectRatio?: boolean

  /**
   * Colour of the placeholder, shown while a new `src` loads and when an image
   * is missing.
   * @default 'neutral'
   */
  placeholderVariant?: 'primary' | 'neutral'
}

const PLACEHOLDER_STYLES = {
  primary: 'from-teal-100 to-teal-200 text-teal-600',
  neutral: 'from-gray-100 to-gray-200 text-gray-700',
}

/**
 * An image with a reserved box, a shimmer while a new `src` loads, and an icon
 * where one fails.
 *
 * A Cloudflare Images `src` with an `aspectRatio` resolves to a `width=<n>`
 * variant and a responsive srcset; the required `sizes` tells the browser which
 * rung to take. It loads lazily. A hero passes `loading="eager"` and
 * `fetchPriority="high"`: React hoists a preload for any `<img>` that is not
 * lazy, so do that for one image a page at most.
 *
 * @example
 * <Image src="/banner.jpg" alt="Banner" aspectRatio="video" sizes="100vw" />
 */
export function Image({
  src,
  alt,
  width,
  height,
  aspectRatio,
  forceAspectRatio = true,
  placeholderVariant = 'neutral',
  className = '',
  sizes,
  onLoad,
  onError,
  ...props
}: ImageProps) {
  const t = useT()
  // An `opacity-0` <img> in SSR markup is invisible without JavaScript, and
  // Chromium will not treat a zero-opacity element as an LCP candidate, so the
  // first render — server or client — is never the loading state (#145).
  const [isLoading, setIsLoading] = useState(false)
  const [hasError, setHasError] = useState(false)
  const imgRef = useRef<HTMLImageElement>(null)

  const { imageSrc, imageSrcSet } = useMemo(() => {
    if (!aspectRatio) {
      return { imageSrc: src, imageSrcSet: undefined as string | undefined }
    }

    return {
      imageSrc: getImageURL(src, getVariantName(aspectRatio)),
      imageSrcSet: getImageSrcSet(src, aspectRatio) || undefined,
    }
  }, [src, aspectRatio])

  // Reset loading and error state when the resolved src changes in place.
  // This happens for a persistent <Image> whose `src` prop mutates, for
  // example the AudioPlayer now-playing thumbnail on a track switch. React's
  // "adjust state during render" pattern runs before paint, so the new
  // image shows its placeholder instead of briefly flashing the previous
  // state, or a stuck error state. The effect below then clears `isLoading`
  // immediately if the new src is already cached.
  const [loadedSrc, setLoadedSrc] = useState(imageSrc)

  if (imageSrc !== loadedSrc) {
    setLoadedSrc(imageSrc)
    setIsLoading(true)
    setHasError(false)
  }

  // Clears the loading state the reset above entered, for a new src the
  // browser had already cached. Such an image can be `complete` before React
  // attaches `onLoad`, so the load event never reaches `handleLoad` and the
  // placeholder would linger over a decoded image. `naturalWidth > 0` excludes
  // broken images, so `onError` still owns the error path.
  useEffect(() => {
    if (!isLoading) {
      return
    }

    const img = imgRef.current

    if (img?.complete && img.naturalWidth > 0) {
      setIsLoading(false)
    }
  }, [imageSrc, isLoading])

  // `aspectRatio` always drives Cloudflare variant and srcset selection
  // (above), but it constrains the layout to a fixed-ratio box only when
  // `forceAspectRatio` is set, the default. A natural-flow caller passes
  // `forceAspectRatio=false` to render the image at its own ratio, while
  // still fetching an optimized variant.
  const boxed = Boolean(aspectRatio) && forceAspectRatio

  const handleLoad = (e: React.SyntheticEvent<HTMLImageElement>) => {
    setIsLoading(false)
    onLoad?.(e)
  }

  const handleError = (e: React.SyntheticEvent<HTMLImageElement>) => {
    setIsLoading(false)
    setHasError(true)
    onError?.(e)
  }

  // An empty `src` must never reach the <img>: the browser treats src=""
  // as a request for the current page URL, which re-downloads the whole
  // document, and React warns about it. This happens when a caller threads
  // an unpopulated SahajCloud image field straight through, for example a bare or
  // absent relationship. Treat a blank src as a missing image: skip the
  // <img> and let the placeholder show.
  const hasSrc = typeof imageSrc === 'string' && imageSrc.trim() !== ''

  const hasImg = !hasError && hasSrc

  const showPlaceholder = isLoading || !hasImg

  // The placeholder is `absolute inset-0`, so an unboxed container has no
  // height and the error icon is invisible (#212). Only while there is no
  // <img>: `overflow-hidden` below would clip a natural-flow <img> taller
  // than the box, loading or loaded.
  const aspectRatioStyles =
    aspectRatio && (boxed || !hasImg)
      ? {
          square: 'aspect-square',
          video: 'aspect-video',
          '4-3': 'aspect-[4/3]',
          '3-2': 'aspect-[3/2]',
          ultrawide: 'aspect-[21/9]',
        }[aspectRatio]
      : ''

  return (
    <div className={`relative ${aspectRatioStyles} overflow-hidden`}>
      {showPlaceholder && (
        // `absolute inset-0` rather than the intrinsic width and height: those
        // would size the overlay to the raw image, not to its rendered box.
        <div
          className={`absolute inset-0 flex items-center justify-center overflow-hidden bg-linear-to-br ${PLACEHOLDER_STYLES[placeholderVariant]}`}
        >
          {hasImg && (
            <div className="absolute inset-0 bg-linear-to-r from-transparent via-white/30 to-transparent animate-shimmer" />
          )}
          {hasError && (
            <>
              <Icon
                aria-label={t('errors.a11y.error_icon')}
                icon={ExclamationCircleIcon}
                size="lg"
              />
              {/* The failed <img> takes its `alt` out of the document with it,
                  so the only description of what is missing would be gone. */}
              {alt && <span className="sr-only">{alt}</span>}
            </>
          )}
        </div>
      )}

      {hasImg && (
        <img
          ref={imgRef}
          alt={alt}
          className={`object-cover ${
            boxed ? 'absolute inset-0 w-full h-full' : ''
          } transition-opacity duration-300 ${isLoading ? 'opacity-0' : 'opacity-100'} ${className}`}
          height={height}
          loading="lazy"
          sizes={sizes}
          src={imageSrc}
          srcSet={imageSrcSet}
          width={width}
          onError={handleError}
          onLoad={handleLoad}
          {...props}
        />
      )}
    </div>
  )
}
