import themeCss from '@/layouts/tailwind.css?raw'

/**
 * The palette, read from the one file that declares it — `--color-teal-600: #427b73;` in the
 * `@theme` block. Read and not copied: a second list of the steps is a second thing to hold in
 * step, on a page whose whole job is to show what that sheet says.
 *
 * The browser cannot answer this. Tailwind emits a `--color-*` custom property only where a
 * utility or a surface token names it, so `getComputedStyle` reports what the build used, not
 * what the theme declares.
 */
const DECLARED = [...themeCss.matchAll(/--color-([a-z][a-z0-9-]*):\s*#[0-9a-f]{3,8}\s*;/gi)].map(
  ([, token]) => token,
)

// A bundler that resolves the import as a stylesheet rather than as text hands back an empty
// string, and the page would draw no swatch and say nothing.
if (DECLARED.length === 0) throw new Error('layouts/tailwind.css declared no --color-* token')

/** `teal-600`, never `error-dark`. */
const STEP = /^([a-z]+)-(\d+)$/

/** Each brand scale, and the steps it declares. */
export const RAMPS = DECLARED.reduce<Record<string, number[]>>((ramps, token) => {
  const step = STEP.exec(token)

  return step ? { ...ramps, [step[1]]: [...(ramps[step[1]] ?? []), Number(step[2])] } : ramps
}, {})

/** The colours that name a meaning rather than a step. */
export const SEMANTIC = DECLARED.filter((token) => !STEP.test(token))
