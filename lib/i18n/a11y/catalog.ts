/**
 * Every locale's screen-reader strings, for the server to mount per request.
 *
 * ⚠ **Server only.** This imports every locale's file, and a browser import would
 * ship all of them in the client bundle. The browser never needs this: the
 * strings reach it inside `pageContext.translations`, already mounted for the
 * request's locale by `loadTranslations` (`server/site-context.ts`).
 */

import type { Locale } from '@/types/sahajcloud'
import type { WebTranslations } from '@/lib/i18n/web-translations'
import { type A11yFile, EN_A11Y, withA11y } from './a11y'
import bg from './bg.json'
import cs from './cs.json'
import de from './de.json'
import el from './el.json'
import es from './es.json'
import fa from './fa.json'
import fi from './fi.json'
import fr from './fr.json'
import hu from './hu.json'
import hy from './hy.json'
import it from './it.json'
import kn from './kn.json'
import nl from './nl.json'
import pl from './pl.json'
import ptBR from './pt-BR.json'
import ro from './ro.json'
import ru from './ru.json'
import tr from './tr.json'
import uk from './uk.json'

/**
 * Each locale's own file. An English variant (`en-AU`) has none and reads
 * English; `a11y.test.ts` holds every other known locale to having one.
 */
export const A11Y_FILES: Partial<Record<Locale, A11yFile>> = {
  bg,
  cs,
  de,
  el,
  es,
  fa,
  fi,
  fr,
  hu,
  hy,
  it,
  kn,
  nl,
  pl,
  'pt-BR': ptBR,
  ro,
  ru,
  tr,
  uk,
}

/**
 * One locale's own file, as it is. An English variant has none, and English is
 * its own words rather than a fallback. `createT`'s floor is the only fallback:
 * it renders English for any key a file lacks.
 */
export function a11yStringsFor(locale: Locale): A11yFile {
  return A11Y_FILES[locale] ?? EN_A11Y
}

/**
 * A locale's SahajCloud strings with its own screen-reader strings mounted.
 *
 * `i18n.ts` calls `withA11y` with `EN_A11Y` instead of reaching for this: it is
 * browser-reachable, and this module pulls in every locale's file.
 */
export function withA11yFor(base: object, locale: Locale): WebTranslations {
  return withA11y(base, a11yStringsFor(locale))
}
