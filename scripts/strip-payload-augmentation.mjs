/**
 * Strips the trailing `declare module 'payload'` augmentation from the downloaded
 * types/payload/payload-types.ts, which the `types:cms` script fetches.
 *
 * SahajCloud emits that block to wire the generated `Config` into Payload's `GeneratedTypes`.
 * This frontend depends on no `payload` package — it talks to SahajCloud through
 * `@payloadcms/sdk`, typed `new PayloadSDK<Config>()` — so the augmentation only fails to compile
 * (`TS2664`). Removing it clears that error and changes nothing about the SDK's typing.
 */

import { readFile, writeFile } from 'node:fs/promises'

const TYPES_PATH = new URL('../types/payload/payload-types.ts', import.meta.url)

// Matches the augmentation block, plus any whitespace before it, through the
// end of the file. The block always comes last, so this is safe to remove.
const AUGMENTATION_RE = /\s*declare module 'payload'[\s\S]*$/

const source = await readFile(TYPES_PATH, 'utf8')

if (!AUGMENTATION_RE.test(source)) {
  console.warn(
    "[strip-payload-augmentation] No `declare module 'payload'` block found — " +
      'upstream format may have changed. Leaving payload-types.ts untouched.',
  )
  process.exit(0)
}

const stripped = source.replace(AUGMENTATION_RE, '') + '\n'
await writeFile(TYPES_PATH, stripped)
console.log("[strip-payload-augmentation] Removed `declare module 'payload'` augmentation.")
