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
 * Builds the loader URL for the `/map` pages. The same URL serves every
 * atlas route: the page address says where the visitor is, so nothing here
 * names a route.
 *
 * Two parameters, the key and `routing=path`, so the widget's route lives in
 * this site's pathname and matches the SSR routes exactly. This is the only
 * mode consistent with these URLs. Under the default `query` mode, the
 * widget would find no `?atlas=` on `/map/nl/amsterdam`, open the atlas
 * root, and replace the very content just server-rendered.
 *
 * Deliberately no `atlas` or `home` parameter. `home` sets the view the
 * bare `/map` shows, and We Meditate's client has no home region, so that is
 * the world list by default. Path mode needs the canonical embed on the
 * client record; production carries it, and the widget logs when it is
 * missing instead of falling back to a per-page route.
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
