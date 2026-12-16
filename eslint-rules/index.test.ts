/**
 * The rules' own fixtures, and the wiring they are worth nothing without.
 * `RuleTester` reports a rule that stops firing, which the tree itself cannot:
 * a tree with no violation in it is green under a broken rule too.
 *
 * The default parser, not `typescript-eslint`'s: every fixture here is plain
 * JSX, and the TS parser carries the 9 MB `typescript` module into this
 * worker for nothing.
 */

import { ESLint, RuleTester } from 'eslint'
import { describe, it, expect } from 'vitest'
import { dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { rules } from './index.js'

const eslint = new ESLint({ cwd: dirname(dirname(fileURLToPath(import.meta.url))) })

/** Every rule id the repo config reports for `code`, read as `filePath`. */
const faults = async (code: string, filePath: string): Promise<string[]> => {
  const [result] = await eslint.lintText(code, { filePath })

  return result.messages.flatMap((message) => (message.ruleId ? [message.ruleId] : []))
}

const ruleTester = new RuleTester({
  languageOptions: {
    ecmaVersion: 'latest',
    parserOptions: { ecmaFeatures: { jsx: true } },
    sourceType: 'module',
  },
})

describe('local/img-loading', () => {
  ruleTester.run('img-loading', rules['img-loading'], {
    invalid: [
      { code: 'const a = <img alt="" src="/x.png" />', errors: [{ messageId: 'unsaid' }] },
      {
        code: ['const a = (', '  <img', '    alt=""', '    src="/x.png"', '  />', ')'].join('\n'),
        errors: [{ messageId: 'unsaid' }],
      },
      // React preloads a srcSet with no src too, so a src-only rule fails open
      // on the shape the `VideoPlayer` fallback is one attribute away from.
      {
        code: 'const a = <img alt="" sizes="100vw" srcSet={ladder} />',
        errors: [{ messageId: 'unsaid' }],
      },
      // The `Avatar` spelling. A regex ending the tag at the first `>` would
      // miss this one and report the compliant one below.
      {
        code: 'const a = <img alt="" src="/x.png" onError={() => reset()} />',
        errors: [{ messageId: 'unsaid' }],
      },
    ],
    valid: [
      'const a = <img alt="" loading="lazy" src="/x.png" />',
      'const a = <img alt="" loading="eager" src="/x.png" />',
      'const a = <img alt="" loading={priority ? "eager" : "lazy"} src={src} />',
      'const a = <img alt="" loading="lazy" sizes="100vw" srcSet={ladder} />',
      'const a = <img alt="" src="/x.png" onError={() => reset()} loading="lazy" />',
      // No src and no srcSet: React hoists nothing.
      'const a = <img alt="" />',
      // The first ⚠ gap in `index.js`: a spread contributes no name.
      'const a = <img alt="" {...props} />',
      // The rule is about the hand-rolled tag. The atom decides its own.
      'const a = <Image alt="" aspectRatio="video" src="/x.png" />',
    ],
  })
})

describe('local/image-aspect-ratio', () => {
  ruleTester.run('image-aspect-ratio', rules['image-aspect-ratio'], {
    invalid: [
      { code: 'const a = <Image alt="" src="/x.png" />', errors: [{ messageId: 'unnamed' }] },
    ],
    valid: [
      'const a = <Image alt="" aspectRatio="video" src="/x.png" />',
      'const a = <img alt="" loading="lazy" src="/x.png" />',
    ],
  })
})

describe('local/no-zod-refine', () => {
  ruleTester.run('no-zod-refine', rules['no-zod-refine'], {
    invalid: [
      {
        code: 'const s = z.string().refine(() => true)',
        errors: [{ messageId: 'handWritten' }],
      },
      {
        code: 'const s = z.string().superRefine(() => {})',
        errors: [{ messageId: 'handWritten' }],
      },
      {
        code: 'const s = z.string().email()',
        errors: [{ messageId: 'methodForm', data: { name: 'email', namespace: 'z' } }],
      },
      {
        code: 'const s = z.string().datetime()',
        errors: [{ messageId: 'methodForm', data: { name: 'datetime', namespace: 'z.iso' } }],
      },
    ],
    valid: [
      // The built-ins the message names.
      'const s = z.string().min(1).max(4).regex(/a/)',
      'const s = z.object({ a: z.email(), b: z.url(), c: z.iso.date() })',
      // No top-level form trims first, so the method is the faithful spelling.
      'const s = z.string().trim().email()',
      // Not a method call on anything: `refine` as a name of its own.
      'const s = refine(() => true)',
      // ⚠ A gap, not a licence: a computed member is a name the rule cannot
      // read, so this one spelling escapes with no disable and no reason.
      'const s = schema["refine"](() => true)',
      // A private name is never Zod's, and `callee.computed` is false here, so
      // the Identifier guard is the only thing excluding it.
      'class A { #refine() {} m() { return this.#refine(() => true) } }',
    ],
  })
})

describe('local/no-cache-lifetime', () => {
  ruleTester.run('no-cache-lifetime', rules['no-cache-lifetime'], {
    invalid: [
      {
        code: "const h = { 'Cache-Control': 'public, max-age=300' }",
        errors: [{ messageId: 'handWritten' }],
      },
      {
        code: "const h = 'public, s-maxage=60'",
        errors: [{ messageId: 'handWritten' }],
      },
      // A composed one escapes a Literal-only rule.
      {
        code: 'const h = `public, max-age=${ttl}`',
        errors: [{ messageId: 'handWritten' }],
      },
    ],
    valid: [
      // The directives that put nothing in a cache.
      "const h = { 'Cache-Control': 'no-store' }",
      "const h = { 'Cache-Control': 'no-cache, private' }",
      // The header's own name is not its value.
      "c.header('Cache-Control', JSON_CACHE_CONTROL)",
      // A selector matches a string value only, so neither of these is read
      // as one.
      'const ttl = 300',
      'const pattern = /max-age/',
    ],
  })
})

describe('local/no-focus-ring', () => {
  ruleTester.run('no-focus-ring', rules['no-focus-ring'], {
    invalid: [
      {
        code: "const c = 'focus:outline-none focus:ring-2 focus:ring-teal-500'",
        errors: [{ messageId: 'handWritten' }],
      },
      {
        code: "const c = 'focus-visible:ring-offset-1'",
        errors: [{ messageId: 'handWritten' }],
      },
      // A variant in front of the one the regex names still draws the ring.
      {
        code: "const c = 'group-focus-visible:ring-2'",
        errors: [{ messageId: 'handWritten' }],
      },
      {
        code: 'const c = `w-4 focus:ring-2 ${colorStyles[color]}`',
        errors: [{ messageId: 'handWritten' }],
      },
    ],
    valid: [
      // The utility that owns the ring, and the classes it is written beside.
      "const c = 'touch-target-overlay shrink-0 focus-ring'",
      // A field marks focus on its border, which is not a ring.
      "const c = 'focus:outline-none focus:border-teal-500'",
      // An always-on ring is not a focus indicator.
      "const c = 'ring-2 ring-white'",
      'const pattern = /focus:ring-/',
    ],
  })
})

describe('local/no-import-in-effect', () => {
  ruleTester.run('no-import-in-effect', rules['no-import-in-effect'], {
    invalid: [
      {
        code: "useEffect(() => { import('hls.js').then(start) }, [])",
        errors: [{ messageId: 'bundled' }],
      },
      {
        code: "useLayoutEffect(() => { const load = async () => (await import('x')).default }, [])",
        errors: [{ messageId: 'bundled' }],
      },
    ],
    valid: [
      "const Lazy = React.lazy(() => import('./Impl'))",
      "const onClick = () => import('./chunk')",
      'useEffect(() => { start() }, [])',
    ],
  })
})

// A rule the config scopes to nothing passes every fixture above and reaches no
// file, which is the failure a tree with no violation in it cannot show.
// `image-variants.test.ts` asks the same of the other rule.
describe('local/img-loading, as the repo config wires it', () => {
  const IMG = 'export const Sample = () => <img alt="" src="/a.png" />\n'

  it('faults a component that leaves loading unsaid', async () => {
    expect(await faults(IMG, 'components/organisms/Sample/Sample.tsx')).toContain(
      'local/img-loading',
    )
  })

  it('leaves a story to its own fixture copy', async () => {
    expect(await faults(IMG, 'components/atoms/Image/Image.stories.tsx')).not.toContain(
      'local/img-loading',
    )
  })
})

// One case per tree in the rule's own `files`, which `eslint.config.js` carries
// because `COMPONENT_FILES` is `.tsx`-only and reaches no `server/` schema.
describe('local/no-zod-refine, as the repo config wires it', () => {
  const SCHEMA = 'export const probe = z.string().refine(() => true)\n'

  it.each([
    ['server/validation.ts'],
    ['lib/seo/probe.ts'],
    ['pages/meditations/probe.ts'],
    ['components/organisms/Sample/Sample.tsx'],
    ['hooks/probe.ts'],
    ['layouts/probe.ts'],
    ['tests/probe.ts'],
    ['types/probe.ts'],
  ])('faults a .refine() in %s', async (filePath) => {
    expect(await faults(SCHEMA, filePath)).toContain('local/no-zod-refine')
  })

  it('leaves a tree the rule does not cover alone', async () => {
    // An ignored path reports nothing at all, which would pass this vacuously.
    expect(await eslint.isPathIgnored('scripts/probe.ts')).toBe(false)
    expect(await faults(SCHEMA, 'scripts/probe.ts')).not.toContain('local/no-zod-refine')
  })
})

describe('local/no-import-in-effect, as the repo config wires it', () => {
  const EFFECT =
    "import { useEffect } from 'react'\n\nexport const useProbe = () => useEffect(() => void import('x'), [])\n"

  it.each([['components/organisms/Sample/Sample.tsx'], ['hooks/useProbe.ts']])(
    'faults an import() in an effect in %s',
    async (filePath) => {
      expect(await faults(EFFECT, filePath)).toContain('local/no-import-in-effect')
    },
  )

  it('leaves a spec alone', async () => {
    expect(await faults(EFFECT, 'hooks/useProbe.test.ts')).not.toContain(
      'local/no-import-in-effect',
    )
  })
})

// `OWNED` in `eslint.config.js` builds one block per owner, and flat config
// replaces a rule's options per block, so what a file is linted with shows
// only through ESLint.
describe('an owned package, as the repo config wires it', () => {
  const AUDIO =
    "import { useAudioPlayer } from 'react-use-audio-player'\n\nexport default useAudioPlayer\n"
  const VIDEO = "import { Slider } from '@videojs/react'\n\nexport default Slider\n"
  const SDK = "import { PayloadSDK } from '@payloadcms/sdk'\n\nexport default PayloadSDK\n"
  const SERVER = "import { getPage } from '@/server/sahajcloud'\n\nexport default getPage\n"
  const BROWSER_SENTRY = "import * as Sentry from '@sentry/react'\n\nexport default Sentry\n"
  const WORKER_SENTRY = "import * as Sentry from '@sentry/cloudflare'\n\nexport default Sentry\n"
  const DEEP =
    "import { getPageBySlug } from '@/server/sahajcloud/pages'\n\nexport default getPageBySlug\n"
  const CONTEXT =
    "import { usePageContext } from 'vike-react/usePageContext'\n\nexport default usePageContext\n"
  // The other export of the banned module: the provider Ladle and the
  // interaction specs mount, which reads nothing.
  const PROVIDER =
    "import { VikeReactProviderPageContext as P } from 'vike-react/usePageContext'\n\nexport default P\n"

  const imports = async (code: string, filePath: string) =>
    (await faults(code, filePath)).filter((ruleId) => ruleId === 'no-restricted-imports')

  it.each([
    [AUDIO, 'components/molecules/Sample/Sample.tsx'],
    [VIDEO, 'components/organisms/Sample/Sample.tsx'],
    [SDK, 'server/routes/api/probe/route.ts'],
    [SDK, 'pages/probe/+data.ts'],
    [BROWSER_SENTRY, 'server/probe.ts'],
    [DEEP, 'server/routes/probe/route.ts'],
    [CONTEXT, 'components/organisms/Sample/Sample.tsx'],
    [CONTEXT, 'layouts/Probe.tsx'],
  ])('is refused at a call site', async (code, filePath) => {
    expect(await imports(code, filePath)).toHaveLength(1)
  })

  it.each([
    [AUDIO, 'hooks/audio/useAudioPlayer.ts'],
    [VIDEO, 'components/molecules/VideoPlayer/probe.tsx'],
    [SDK, 'server/sahajcloud/payload-client.ts'],
    [WORKER_SENTRY, 'server/probe.ts'],
    [BROWSER_SENTRY, 'layouts/Probe.tsx'],
    // A spec or a story may import what its subject wraps.
    [AUDIO, 'components/molecules/Sample/Sample.test.tsx'],
    [VIDEO, 'components/organisms/Sample/Sample.stories.tsx'],
    [SERVER, 'server/routes/probe/route.ts'],
    [CONTEXT, 'hooks/usePageContext.ts'],
    // Ladle needs no owner row, because the ban names the hook and not the
    // module.
    [PROVIDER, '.ladle/components.tsx'],
  ])('passes where it is owned or out of scope', async (code, filePath) => {
    expect(await imports(code, filePath)).toEqual([])
  })

  it('keeps every other ban in an owner', async () => {
    expect(await imports(VIDEO, 'hooks/audio/useAudioPlayer.ts')).toHaveLength(1)
    expect(await imports(SERVER, 'hooks/audio/useAudioPlayer.ts')).toHaveLength(1)
    expect(await imports(SERVER, 'components/molecules/VideoPlayer/probe.tsx')).toHaveLength(1)
    expect(await imports(BROWSER_SENTRY, 'server/sahajcloud/payload-client.ts')).toHaveLength(1)
  })

  it('still lets a server-side page file reach into server/', async () => {
    expect(await imports(SERVER, 'pages/probe/+data.ts')).toEqual([])
    expect(await imports(SERVER, 'pages/probe/+Page.tsx')).toHaveLength(1)
  })
})

describe('local/no-cache-lifetime, as the repo config wires it', () => {
  const TTL = "export const h = { 'Cache-Control': 'public, max-age=300' }\n"

  it('faults a lifetime written at a route', async () => {
    expect(await faults(TTL, 'server/routes/probe/route.ts')).toContain('local/no-cache-lifetime')
  })

  it.each([['server/cache-headers.ts'], ['server/routes/probe/route.test.ts']])(
    'leaves %s alone',
    async (filePath) => {
      expect(await faults(TTL, filePath)).not.toContain('local/no-cache-lifetime')
    },
  )
})

describe('local/no-focus-ring, as the repo config wires it', () => {
  const RING = "export const c = 'focus:ring-2 focus:ring-teal-500'\n"

  it('faults a ring drawn at a component', async () => {
    expect(await faults(RING, 'components/atoms/Probe/Probe.tsx')).toContain('local/no-focus-ring')
  })

  it.each([['components/atoms/Probe/Probe.test.tsx'], ['server/routes/probe/route.ts']])(
    'leaves %s alone',
    async (filePath) => {
      expect(await faults(RING, filePath)).not.toContain('local/no-focus-ring')
    },
  )
})

describe('dangerouslySetInnerHTML, as the repo config wires it', () => {
  const HTML = 'export const S = ({ h }) => <div dangerouslySetInnerHTML={{ __html: h }} />\n'
  const RULE = '@eslint-react/dom-no-dangerously-set-innerhtml'

  // The rule arrives with the react plugin's recommended set, and
  // `--max-warnings 0` makes its warning a failure. Nothing else holds this.
  it('is refused in a component', async () => {
    expect(await faults(HTML, 'pages/map/_components/AtlasContent.tsx')).toContain(RULE)
  })
})

describe('navigator.clipboard, as the repo config wires it', () => {
  const COPY = 'export const copy = (text: string) => navigator.clipboard.writeText(text)\n'

  it('is refused outside useClipboard', async () => {
    expect(await faults(COPY, 'components/molecules/Sample/Sample.tsx')).toContain(
      'no-restricted-properties',
    )
    expect(await faults(COPY, 'hooks/useClipboard.ts')).not.toContain('no-restricted-properties')
  })
})

describe('Sentry.captureMessage, as the repo config wires it', () => {
  const CAPTURE =
    "import * as Sentry from '@sentry/cloudflare'\n\nexport const go = () => Sentry.captureMessage('x')\n"

  it('is refused at a read', async () => {
    expect(await faults(CAPTURE, 'server/sahajcloud/probe.ts')).toContain(
      'no-restricted-properties',
    )
  })

  it.each([['server/error-utils.ts'], ['server/routes/api/_proxy-failure.ts']])(
    'passes in %s',
    async (filePath) => {
      expect(await faults(CAPTURE, filePath)).not.toContain('no-restricted-properties')
    },
  )
})

describe('a bare fetch, as the repo config wires it', () => {
  const FETCH = "export const go = () => fetch('/api/x')\n"

  it.each([
    ['components/organisms/Sample/Sample.tsx'],
    ['server/probe.ts'],
    ['pages/probe/+data.ts'],
  ])('is refused in %s', async (filePath) => {
    expect(await faults(FETCH, filePath)).toContain('no-restricted-globals')
  })

  it.each([
    ['server/sahajcloud/fetch.ts'],
    ['components/organisms/FormBuilder/FormBuilder.tsx'],
    ['components/organisms/RelatedContent/RelatedContentLoader.tsx'],
    ['lib/live-preview/document.tsx'],
  ])('passes in %s, which owns one of the four calls', async (filePath) => {
    expect(await faults(FETCH, filePath)).not.toContain('no-restricted-globals')
  })
})

describe('local/no-bare-import-meta-env', () => {
  ruleTester.run('no-bare-import-meta-env', rules['no-bare-import-meta-env'], {
    invalid: [
      { code: 'const a = import.meta.env?.DEV\n', errors: [{ messageId: 'bare' }] },
      { code: 'const a = import.meta.env\n', errors: [{ messageId: 'bare' }] },
      // Prose is rewritten too, which is how a file with four plainly-spelled
      // reads earned the warning.
      {
        code: '/** baseURL: import.meta.env (build-time) */\nexport const a = 1\n',
        errors: [{ messageId: 'bare' }],
      },
    ],
    valid: [
      'const a = import.meta.env.DEV\n',
      '/** reads them through `import.meta.env.PUBLIC__*` */\nexport const a = 1\n',
      'import.meta.hot?.accept()\n',
    ],
  })
})

// One case per tree in the rule's own `files`: Vike transforms all seven, and
// `COMPONENT_FILES` reaches only three of them.
describe('local/no-bare-import-meta-env, as the repo config wires it', () => {
  const BARE = 'export const a = import.meta.env?.DEV\n'

  it.each([
    ['components/organisms/Sample/Sample.tsx'],
    ['hooks/probe.ts'],
    ['layouts/probe.ts'],
    ['lib/i18n/probe.ts'],
    ['pages/probe/+data.ts'],
    ['server/probe.ts'],
    ['types/probe.ts'],
  ])('faults a bare import.meta.env in %s', async (filePath) => {
    expect(await faults(BARE, filePath)).toContain('local/no-bare-import-meta-env')
  })

  it.each([
    // Nothing here is transformed by Vike: a declaration file reaches no module
    // graph, and vitest and Ladle load no Vike plugin.
    ['types/probe.d.ts'],
    ['lib/i18n/probe.test.ts'],
    ['components/atoms/Link/Link.stories.tsx'],
  ])('leaves %s alone', async (filePath) => {
    expect(await eslint.isPathIgnored(filePath)).toBe(false)
    expect(await faults(BARE, filePath)).not.toContain('local/no-bare-import-meta-env')
  })
})
