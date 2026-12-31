/**
 * The repo's own ESLint rules — a flat-config plugin, no package.
 *
 * Each rule here owns its id, and that is the whole reason the directory
 * exists. `no-restricted-syntax` is a single id shared with the untranslated-
 * copy selectors in `eslint.config.js`: a second block covering the same files
 * would replace those selectors instead of adding to them, and an
 * `eslint-disable no-restricted-syntax` region — the spelling AGENTS.md tells
 * an author to write for a site that cannot be translated yet — turns off every
 * selector in reach with it. `local/img-loading` is scoped and silenced on its
 * own (#152).
 *
 * Plain JS, because `eslint.config.js` loads this before any transpile.
 * `index.d.ts` beside it is what lets `index.test.ts` import it under
 * `tsc --noEmit`.
 */

/**
 * Does the tag spell `name` itself?
 *
 * ⚠ An attribute arriving through `{...props}` contributes no name, so a tag
 * whose spread carries the `src` is passed rather than reported: reporting it
 * would ask an author to annotate correct code.
 */
const spells = (node, name) =>
  node.attributes.some(
    (attribute) => attribute.type === 'JSXAttribute' && attribute.name.name === name,
  )

/** The tag's own name, or `null` for a member expression such as `<Foo.Bar>`. */
const tagName = (node) => (node.name.type === 'JSXIdentifier' ? node.name.name : null)

/**
 * React 19 hoists a `<link rel="preload" as="image">` for every `<img>` carrying a `src` or a
 * `srcSet`, unless it says `loading="lazy"` or `fetchPriority="low"` — measured against
 * `react-dom@19.3.1`. The `Image` atom decides that from its `priority` prop; a hand-rolled
 * `<img>` has nothing deciding it, which is how #142, #145 and #150 each fixed one site only.
 *
 * @type {import('eslint').Rule.RuleModule}
 */
const imgLoading = {
  create(context) {
    return {
      JSXOpeningElement(node) {
        if (tagName(node) !== 'img') return
        if (!spells(node, 'src') && !spells(node, 'srcSet')) return
        // ⚠ Presence, not value: `loading={loading}` handed `undefined` passes and preloads
        // anyway. An exemption list of the eager call sites would rot as a hero moves (#206).
        if (spells(node, 'loading')) return

        context.report({ node: node.name, messageId: 'unsaid' })
      },
    }
  },
  meta: {
    docs: {
      description: 'require an explicit `loading` on a hand-rolled <img> React would preload',
    },
    messages: {
      unsaid:
        'This <img> preloads: name loading="lazy", or loading="eager" when the page wants the preload.',
    },
    schema: [],
    type: 'problem',
  },
}

/**
 * An `<Image>` with no `aspectRatio` resolves no Cloudflare variant, so the box gets the
 * full-size original (#146). `sizes` is a requirement of `ImageProps` instead, because a source
 * rule reads presence: `sizes={sizes}` handed `undefined` passes it (#206). The ratio stays a
 * rule — it is optional by design, for an `<Image>` whose src is not Cloudflare's.
 *
 * @type {import('eslint').Rule.RuleModule}
 */
const imageAspectRatio = {
  create(context) {
    return {
      JSXOpeningElement(node) {
        if (tagName(node) !== 'Image') return
        if (spells(node, 'aspectRatio')) return

        context.report({ node: node.name, messageId: 'unnamed' })
      },
    }
  },
  meta: {
    docs: { description: 'require an aspectRatio on every <Image>' },
    messages: {
      unnamed:
        '<Image> without aspectRatio serves the full-size original: name the ratio its box draws.',
    },
    schema: [],
    type: 'problem',
  },
}

/** `z.string().<format>()`, each deprecated by Zod 4 for a top-level parser. */
const TOP_LEVEL_FORMATS = new Set([
  'base64',
  'base64url',
  'cuid',
  'cuid2',
  'e164',
  'email',
  'emoji',
  'guid',
  'ipv4',
  'ipv6',
  'jwt',
  'nanoid',
  'ulid',
  'url',
  'uuid',
])

/** The same, for the formats Zod 4 groups under `z.iso`. */
const ISO_FORMATS = new Set(['date', 'datetime', 'duration', 'time'])

/** Is `node` the call `<anything>.string()`? */
const isStringSchema = (node) =>
  node.type === 'CallExpression' &&
  node.callee.type === 'MemberExpression' &&
  !node.callee.computed &&
  node.callee.property.name === 'string'

/**
 * Zod 4 ships a parser for most of what a `.refine()` would hand-write, and for a format spelled
 * on `z.string()`. A predicate hides the constraint from the schema and from the type.
 *
 * ⚠ It reads the method name alone, so a non-Zod `.refine()` reports too. A format is read only
 * directly on `.string()`: nothing top-level trims first.
 *
 * @type {import('eslint').Rule.RuleModule}
 */
const noZodRefine = {
  create(context) {
    return {
      CallExpression(node) {
        const { callee } = node

        if (callee.type !== 'MemberExpression' || callee.computed) return
        if (callee.property.type !== 'Identifier') return

        const { name } = callee.property

        if (name === 'refine' || name === 'superRefine') {
          context.report({ node: callee.property, messageId: 'handWritten' })

          return
        }

        if (!isStringSchema(callee.object)) return

        const namespace = TOP_LEVEL_FORMATS.has(name) ? 'z' : ISO_FORMATS.has(name) ? 'z.iso' : null

        if (namespace) {
          context.report({
            node: callee.property,
            messageId: 'methodForm',
            data: { name, namespace },
          })
        }
      },
    }
  },
  meta: {
    docs: { description: 'prefer a built-in Zod parser over a .refine() predicate' },
    messages: {
      handWritten:
        'Try a built-in first: .regex(), .min(), z.email(), z.url(), z.iso.date(). Keep .refine() only with an eslint-disable naming the reason.',
      methodForm: 'Zod 4 deprecates z.string().{{name}}(): write {{namespace}}.{{name}}().',
    },
    schema: [],
    type: 'suggestion',
  },
}

/**
 * Vike's SSR build bundles a dynamically imported module into `dist/server`
 * even from an effect that never runs there: an in-effect `import('hls.js')`
 * once left ~1.1 MB in the Worker (`components/AGENTS.md`).
 *
 * @type {import('eslint').Rule.RuleModule}
 */
const noImportInEffect = {
  create(context) {
    return {
      'CallExpression[callee.name=/^use(Layout)?Effect$/] ImportExpression'(node) {
        context.report({ node, messageId: 'bundled' })
      },
    }
  },
  meta: {
    docs: { description: 'refuse a dynamic import() inside an effect' },
    messages: {
      bundled:
        'An import() in an effect still lands in the Worker bundle: load it with ClientOnly + React.lazy in the directory index (components/AGENTS.md).',
    },
    schema: [],
    type: 'problem',
  },
}

/**
 * The directives that put a response in a cache for a time. `no-store`,
 * `no-cache` and `private` set no lifetime, so each stays the platform's own
 * single token at the route that answers.
 */
const CACHE_LIFETIME = /max-age|s-maxage|stale-while-revalidate/

/**
 * A lifetime written at a route drifts from the two in
 * `server/cache-headers.ts`, and `server/CACHING.md` owns the figures a reader
 * checks against. The edge in front of SahajCloud, not this Worker, is what
 * makes a short one affordable.
 *
 * @type {import('eslint').Rule.RuleModule}
 */
const noCacheLifetime = {
  create(context) {
    const report = (node) => context.report({ node, messageId: 'handWritten' })

    return {
      [`Literal[value=/${CACHE_LIFETIME.source}/]`]: report,
      [`TemplateElement[value.raw=/${CACHE_LIFETIME.source}/]`]: report,
    }
  },
  meta: {
    docs: { description: 'refuse a Cache-Control lifetime written outside server/cache-headers' },
    messages: {
      handWritten: 'A cache lifetime is a constant from @/server/cache-headers (docs/stack.md).',
    },
    schema: [],
    type: 'problem',
  },
}

/**
 * The ring utilities under a focus variant. A border tint (`focus:border-*`) is
 * a field's own treatment rather than a ring, and `focus:outline-none` alone is
 * what those fields pair it with, so neither is here.
 */
const FOCUS_RING = /(?:focus|focus-visible):ring-/

/**
 * A focus ring spelled at a component. `focus-ring` resolves its colour and offset band against
 * the surrounding surface, so a per-variant colour drifts under the 3:1 of WCAG 2.1 SC 1.4.11 —
 * a lighter brand teal measured 2.70 on white — and a width with no `ring-offset-<color>` draws a white
 * band on a dark surface (#133).
 *
 * @type {import('eslint').Rule.RuleModule}
 */
const noFocusRing = {
  create(context) {
    const report = (node) => context.report({ node, messageId: 'handWritten' })

    return {
      [`Literal[value=/${FOCUS_RING.source}/]`]: report,
      [`TemplateElement[value.raw=/${FOCUS_RING.source}/]`]: report,
    }
  },
  meta: {
    docs: { description: 'refuse a focus ring drawn outside the `focus-ring` utility' },
    messages: {
      handWritten:
        'A focus ring is the `focus-ring` utility from layouts/tailwind.css (docs/stack.md).',
    },
    schema: [],
    type: 'problem',
  },
}

/**
 * Vike's own pattern, from
 * `node_modules/vike/dist/node/vite/plugins/pluginReplaceConstantsEnvVars.js`. The `(?!\.)` is
 * what makes `import.meta.env.DEV` fine and `import.meta.env?.DEV` a hit.
 */
const BARE_IMPORT_META_ENV = /\bimport\.meta\.env(?!\.)/g

/**
 * Vike replaces a bare `import.meta.env` with `null` across a module's whole text, and its regex
 * cannot see through `?.` to the property access — so `import.meta.env?.DEV` was served as
 * `null?.DEV`, and both dev-only guards it fronted were dead in every environment (#442). Vite
 * resolves the property form itself, on each side and in a build.
 *
 * Read from the source text rather than the AST, because the replacement is textual: a JSDoc
 * mention is rewritten too, and a private variable named after the prefix is served as its value.
 *
 * @type {import('eslint').Rule.RuleModule}
 */
const noBareImportMetaEnv = {
  create(context) {
    return {
      'Program:exit'() {
        const source = context.sourceCode.getText()

        for (const match of source.matchAll(BARE_IMPORT_META_ENV)) {
          context.report({
            loc: context.sourceCode.getLocFromIndex(match.index),
            messageId: 'bare',
          })
        }
      },
    }
  },
  meta: {
    docs: { description: 'refuse a bare `import.meta.env`, which Vike replaces with `null`' },
    messages: {
      bare: 'Name the variable. Vike replaces a bare `import.meta.env` with `null`, in prose too.',
    },
    schema: [],
    type: 'problem',
  },
}

export const rules = {
  'image-aspect-ratio': imageAspectRatio,
  'img-loading': imgLoading,
  'no-bare-import-meta-env': noBareImportMetaEnv,
  'no-cache-lifetime': noCacheLifetime,
  'no-focus-ring': noFocusRing,
  'no-import-in-effect': noImportInEffect,
  'no-zod-refine': noZodRefine,
}
