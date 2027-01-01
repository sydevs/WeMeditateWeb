import React from 'react'
import { ClientOnly } from 'vike-react/ClientOnly'
import type { VideoPlayerProps } from './VideoPlayer'
import { BOUNDED_POSTER_SIZES, posterSrcSet, posterURL } from './poster'

const VideoPlayerLazy = React.lazy(() =>
  import('./VideoPlayer').then((mod) => ({ default: mod.VideoPlayer })),
)

/**
 * The SSR-and-hydration fallback: the poster, or an empty placeholder, in the same container as
 * the real player, with `object-cover` so hydration shifts nothing and this still gives an LCP
 * image with no player loaded. It is the only poster in the server HTML, so `loading="eager"` —
 * React 19 hoists a preload for any `<img>` that is not `loading="lazy"` — over the whole ladder.
 */
function VideoPlayerFallback({
  poster,
  posterSizes = BOUNDED_POSTER_SIZES,
  className,
}: Pick<VideoPlayerProps, 'poster' | 'posterSizes' | 'className'>) {
  const srcSet = posterSrcSet(poster)

  // Video.js 10 ships no default 16:9 box, so `VideoPlayer` declares `aspect-video` on the skin
  // to match the one below.
  return (
    <div className={`relative w-full overflow-hidden rounded-card bg-grey-1000 ${className ?? ''}`}>
      {poster ? (
        <img
          alt=""
          className="aspect-video w-full object-cover"
          loading="eager"
          sizes={srcSet ? posterSizes : undefined}
          src={posterURL(poster)}
          srcSet={srcSet}
        />
      ) : (
        <div className="aspect-video w-full" />
      )}
    </div>
  )
}

/**
 * The site's video player: an HLS stream in Video.js's skin, with a poster, optional subtitles
 * (inline cues, or a `.vtt` per language) and an optional playback window for a clip. Use it for
 * every video, never a bare `<video>`. Set `autoLoad` where playback is the page's main purpose.
 *
 * Video.js and the hls.js engine it bundles need browser media APIs, so, as for every
 * browser-only component here (components/AGENTS.md), `ClientOnly` and `React.lazy` keep it out
 * of the SSR-and-Workers bundle entirely rather than lazy within it. The poster is the fallback.
 */
export function VideoPlayer(props: VideoPlayerProps) {
  if (!props.hlsUrl) {
    return null
  }

  return (
    <ClientOnly
      fallback={
        <VideoPlayerFallback
          className={props.className}
          poster={props.poster}
          posterSizes={props.posterSizes}
        />
      }
    >
      <VideoPlayerLazy {...props} />
    </ClientOnly>
  )
}

export type { VideoPlayerProps } from './VideoPlayer'
