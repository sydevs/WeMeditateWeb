# Routes (`pages/`)

- **The page route is the last route offered any URL, and `precedence` is what says so.**
  [pages/[slug]/+route.ts]([slug]/+route.ts) matches a page at any depth — one to six
  segments, keyed on the terminal slug — so it also matches `/map/nl/amsterdam` and
  `/meditations/105`. `matchPageRoute`
  ([lib/urls/document-routes.ts](../lib/urls/document-routes.ts)) returns a negative
  `precedence`, which Vike sorts below every other kind of match. **A new route under
  `pages/` needs nothing**: it wins by default.
  - ⚠ **The failure is silent.** Drop that value and two matching route functions resolve in
    an order nothing states; the loser renders the winner's "page not found" with a 200. There is
    no error. `onBeforeRoute.test.ts` resolves the real route files by precedence and names the
    winner, so a removal fails there.
  - A `RESERVED_SEGMENTS` list used to do this one word at a time, and could only ever cover
    the first segment.
- **A page's address is its `path`, never its slug.** SahajCloud composes the nested,
  unprefixed `subtle-system/kundalini` and every link, sitemap row and canonical is built from
  it through `documentHref`. The route finds the page by its terminal slug alone and
  [[slug]/+data.ts]([slug]/+data.ts) 302s to `path` where the two differ, so a link spelled
  from a bare slug is a redirect hop rather than a broken URL — and a page read that omits
  `path` from its `select` loses the link entirely.
