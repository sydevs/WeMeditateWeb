# Routes (`pages/`)

- **The page route is the last route offered any URL, and `precedence` is what says so.**
  [pages/[slug]/+route.ts]([slug]/+route.ts) matches a page at any depth — one to six
  segments, keyed on the terminal slug — so it also matches `/map/nl/amsterdam` and
  `/meditations/105`. `matchPageRoute`
  ([lib/urls/document-routes.ts](../lib/urls/document-routes.ts)) returns a negative
  `precedence`, which Vike sorts below every other kind of match. **A new route under
  `pages/` needs nothing**: it wins by default.
  - **A URL no route owns now costs a SahajCloud read.** The matcher claims any path of one to
    six segments, so `/blog/2020/some-post` reaches `+data.ts` and spends the config, page and
    status reads before its 404, where it used to match nothing. `slugSchema` still refuses a
    segment with a dot, an upper-case letter or an underscore, so a scan for `/wp-admin/setup.php`
    costs nothing. Watch the 404 rate if inbound junk grows.
  - ⚠ **The failure is silent.** Drop that value and two matching route functions resolve in
    an order nothing states; the loser renders the winner's "page not found" with a 200. There is
    no error. `onBeforeRoute.test.ts` resolves the real route files by precedence and names the
    winner, so a removal fails there.
- **A page's address is its `path`, never its slug.** SahajCloud composes the nested,
  unprefixed `subtle-system/kundalini` and every link, sitemap row and canonical is built from
  it through `documentHref`. The route finds the page by its terminal slug alone and
  [[slug]/+data.ts]([slug]/+data.ts) 302s to `path` where the two differ, so a link spelled
  from a bare slug is a redirect hop rather than a broken URL — and a page read that omits
  `path` from its `select` loses the link entirely.
