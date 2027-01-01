import { useState } from 'react'
import founderImage from '@/assets/smnd.webp'

/**
 * The founder's portrait beside the player.
 *
 * Her initials sit under the photo, so a slow or failed load shows them
 * instead of an empty disc, and the `<img>` needs no opacity gate to appear
 * without JavaScript (#145).
 */
export function FounderPortrait({ name }: { name: string }) {
  const [hasError, setHasError] = useState(false)
  const initials = name
    .split(' ')
    .map((word) => word[0])
    .filter(Boolean)
    .slice(0, 2)
    .join('')
    .toUpperCase()

  return (
    <div className="relative inline-flex w-16 h-16 @4xl:w-32 @4xl:h-32 flex-shrink-0 items-center justify-center overflow-hidden rounded-full bg-surface-brand text-title font-medium text-on-dark">
      <span aria-hidden="true" className={hasError ? '' : 'absolute'}>
        {initials}
      </span>
      {hasError ? (
        <span className="sr-only">{name}</span>
      ) : (
        <img
          alt={name}
          className="w-full h-full object-cover absolute inset-0"
          // React hoists a `<link rel="preload" as="image">` for any <img>
          // that is not lazy, and the portrait is never the page's hero.
          loading="lazy"
          src={founderImage}
          onError={() => setHasError(true)}
        />
      )}
    </div>
  )
}
