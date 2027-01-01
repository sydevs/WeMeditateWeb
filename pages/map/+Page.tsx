import { useData } from 'vike-react/useData'
import type { MapPageData } from './+data'
import { AtlasContent } from './_components/AtlasContent'

/**
 * An atlas page: `/map`, `/map/:region-path`, or `/map/:region-path/:eventId`.
 *
 * The server owns the `<head>`, built in `+data.ts` from the endpoint's SEO document. The children
 * own the body: the content renders inside `<sahaj-atlas>`, which the loader adopts and
 * `createRoot` then replaces. So one document serves both audiences, and the widget never writes
 * to a host's head — which is what makes the split safe rather than a race.
 */
export function Page() {
  const { atlas, languages, base } = useData<MapPageData>()
  const embedKey = import.meta.env.PUBLIC__SAHAJ_ATLAS_KEY

  return (
    <>
      {/* `block` plus a definite height opts into the widget's contained map mode
          (SahajAtlasWeb#170). ⚠ `height`, never `min-height`: the widget's own `height: 100%`
          then resolves to zero against an `auto` parent, and it renders uncontained, filling the
          window under our `z-50` nav. `overflow-y-auto` keeps the content reachable with no JS. */}
      <sahaj-atlas className="block h-full overflow-y-auto">
        {atlas && <AtlasContent languages={languages} seo={atlas} />}
      </sahaj-atlas>

      {/* `type="module"` is required and `async` and `defer` are omitted, per the loader's
          documented contract. `auto.js` is the published loader, and installing the `embed.js` it
          fetches is the documented way to get a 404 — the contract is SahajAtlasWeb's
          `docs/embedding.md`. `routing=path` keeps the route in this site's pathname under
          `base`, this page's own declaration of where its routes start
          (sydevs/SahajAtlasWeb#667); under the default `query` mode the widget finds no `?atlas=`
          on `/map/nl/amsterdam` and replaces the content just server-rendered. Deliberately no
          `atlas` or `home`: both set the view the bare `/map` shows, so a route of this page's
          own there would fold every deep link back to it. */}
      {embedKey && (
        <script
          src={`https://sahajatlas.com/auto.js?${new URLSearchParams({ key: embedKey, routing: 'path', base })}`}
          type="module"
        />
      )}
    </>
  )
}
