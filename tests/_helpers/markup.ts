/**
 * Assertion primitives for `renderToStaticMarkup` output. A server render is a string, not a DOM
 * (`docs/rules/testing.md`), so a test that cares *which* element carries an attribute has to
 * narrow the HTML string itself.
 *
 * Each returns the empty string when nothing matches, so assert something positive about the
 * result before asserting an absence: `not.toContain` passes on the empty string whatever it is
 * given.
 */

/** The opening `<a>` tag carrying this href, or the empty string. */
export function anchorFor(html: string, href: string): string {
  const at = html.indexOf(`href="${href}"`)

  return at === -1 ? '' : html.slice(html.lastIndexOf('<a', at), html.indexOf('>', at) + 1)
}

/**
 * The opening `<tag>` of the first one in `html`, or the empty string.
 *
 * The whole tag, so an assertion about an attribute other than `class` reads
 * off one element rather than the whole page.
 */
export function openTag(html: string, tag: string): string {
  const at = html.indexOf(`<${tag}`)

  return at === -1 ? '' : html.slice(at, html.indexOf('>', at) + 1)
}

/** Every opening `<tag>` in `html`, in document order, for an assertion across siblings. */
export function openTags(html: string, tag: string): string[] {
  const tags: string[] = []

  for (let at = html.indexOf(`<${tag}`); at !== -1; at = html.indexOf(`<${tag}`, at + 1)) {
    tags.push(html.slice(at, html.indexOf('>', at) + 1))
  }

  return tags
}
