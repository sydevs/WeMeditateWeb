/**
 * The Sahaj Atlas widget embed for the `/map` pages.
 *
 * The loader (`auto.js`, about 3 KiB) adopts the server-rendered
 * `<sahaj-atlas>` element, then fetches the widget itself when the element
 * nears the viewport. Every setting rides on this URL. The element takes
 * no attributes, because a platform that sanitizes saved HTML strips
 * unknown attributes, but leaves a script URL's query string intact.
 */

/** Where the loader is published. See the contract recorded in `docs/embedding.md`. */
const ATLAS_LOADER_ORIGIN = 'https://sahajatlas.com'

/**
 * Builds the loader URL for the `/map` pages: the key and `routing=path`.
 *
 * Under the default `query` mode the widget would find no `?atlas=` on
 * `/map/nl/amsterdam`, open the atlas root, and replace the very content just
 * server-rendered, so the route has to live in this site's pathname. Path
 * mode needs the client record's canonical embed to name this host and
 * `/map`. Where it does not, the widget logs that and falls back to query
 * routing, which opens the world list on a deep link: no parameter covers
 * for that.
 *
 * Deliberately no `atlas` or `home`. They set the view the bare `/map` shows,
 * so a page's own route there would fold every deep link back to `/map`. We
 * Meditate's client has no home region, so `/map` is the world list.
 *
 * @param options.key - The published client key (public by design)
 */
export function atlasEmbedSrc(options: { key: string }): string {
  const params = new URLSearchParams({
    key: options.key,
    routing: 'path',
  })

  return `${ATLAS_LOADER_ORIGIN}/auto.js?${params.toString()}`
}
