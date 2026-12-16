# Routes (`pages/`)

- **The page route is the last route offered any URL, and `precedence` is what says so.**
  [pages/[slug]/+route.ts]([slug]/+route.ts) matches a page at any depth, keyed on the terminal
  slug, so it also claims URLs another route owns. `matchPageRoute`
  ([lib/urls/document-routes.ts](../lib/urls/document-routes.ts)) returns a negative
  `precedence`, which Vike sorts below every other kind of match. **A new route under
  `pages/` needs nothing**: it wins by default.
  - **A URL no route owns now costs a SahajCloud read.** `/blog/2020/some-post` reaches
    `+data.ts` and spends the config, page and status reads before its 404, where it used to
    match nothing. `slugSchema` refuses the shapes a vulnerability scan probes, so those still
    cost nothing. Watch the 404 rate if inbound junk grows.
  - ⚠ **The failure is silent.** Drop that value and two matching route functions resolve in
    an order nothing states; the loser renders the winner's "page not found" with a 200. There is
    no error. `onBeforeRoute.test.ts` holds it.
- **A page's address is its `path`, never its slug.** SahajCloud composes the nested,
  unprefixed `subtle-system/kundalini` and every link, sitemap row and canonical is built from
  it through `documentHref`. The route finds the page by its terminal slug alone and
  [[slug]/+data.ts]([slug]/+data.ts) 302s to `path` where the two differ, so a link spelled
  from a bare slug is a redirect hop rather than a broken URL.
