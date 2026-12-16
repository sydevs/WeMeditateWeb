/**
 * SahajCloud configuration context, using Hono's Context Storage.
 *
 * This module gives request-scoped access to SahajCloud configuration (apiKey,
 * baseURL). A caller does not pass these values explicitly.
 *
 * Usage:
 * - In server/entry.ts, register the contextStorage() middleware.
 * - In SahajCloud client functions, call getSahajCloudContext() to read the config.
 */

import { getContext } from 'hono/context-storage'
import type { Context } from 'hono'
import { z } from 'zod'
import { apiKeySchema, baseUrlSchema } from '@/server/validation'

/**
 * Hono environment type for Cloudflare Workers bindings.
 *
 * This defines only runtime bindings. `PUBLIC__*` variables are
 * build-time: Vite embeds them from `.env.production`, and code reads
 * them through `import.meta.env.PUBLIC__*`, not `context.env`.
 */
export type SahajCloudEnv = {
  Bindings: {
    SAHAJCLOUD_API_KEY?: string
    SENTRY_DSN?: string
  }
}

/** SahajCloud configuration returned by getSahajCloudContext() */
export interface SahajCloudContext {
  apiKey: string
  baseURL: string
}

/**
 * Zod schema for validating SahajCloud context configuration.
 * Uses shared schemas from validation.ts for consistency.
 */
const sahajCloudContextSchema = z.object({
  apiKey: apiKeySchema,
  baseURL: z.string('PUBLIC__SAHAJCLOUD_URL is not set in this build').pipe(baseUrlSchema),
})

/**
 * Gets the Hono context, or returns undefined when none is available.
 * This handles code that runs outside a request context, for example
 * local development without the Workers runtime.
 */
function tryGetContext(): Context<SahajCloudEnv> | undefined {
  try {
    return getContext<SahajCloudEnv>()
  } catch {
    return undefined
  }
}

/**
 * Gets SahajCloud configuration from Hono's context storage.
 * Uses Zod for validation with clear error messages.
 *
 * Configuration sources:
 * - apiKey: Cloudflare Workers context (runtime secret), or `SAHAJCLOUD_API_KEY` from Vite's
 *   env in dev — named without the `import.meta.env.` prefix because Vike inlines a
 *   non-`PUBLIC__` variable's value wherever that prefix names it, a comment included
 * - baseURL: `import.meta.env.PUBLIC__SAHAJCLOUD_URL` (build-time, from .env.production or
 *   .env.local); only development falls back to a local SahajCloud
 *
 * @returns SahajCloud configuration with apiKey and baseURL
 * @throws Error if configuration validation fails
 */
export function getSahajCloudContext(): SahajCloudContext {
  const context = tryGetContext()

  const apiKey = context?.env?.SAHAJCLOUD_API_KEY || import.meta.env.SAHAJCLOUD_API_KEY

  // A production build without the URL fails here, on its first read, rather than send every
  // read to a localhost no Worker can reach and surface as a network outage.
  const baseURL =
    import.meta.env.PUBLIC__SAHAJCLOUD_URL ||
    (import.meta.env.DEV ? 'http://localhost:3000' : undefined)

  const result = sahajCloudContextSchema.safeParse({ apiKey, baseURL })

  if (!result.success) {
    const errorMessage = result.error.issues
      .map((i) => `${i.path.join('.')}: ${i.message}`)
      .join('; ')

    throw new Error(`SahajCloud context validation failed: ${errorMessage}`)
  }

  return {
    apiKey: result.data.apiKey,
    baseURL: result.data.baseURL,
  }
}
