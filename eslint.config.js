import { defineConfig } from 'eslint/config'
import globals from 'globals'
import reactPlugin from '@eslint-react/eslint-plugin'
import stylistic from '@stylistic/eslint-plugin'
import perfectionist from 'eslint-plugin-perfectionist'
import prettierConfig from 'eslint-config-prettier'
import prettier from 'eslint-plugin-prettier'
import storybook from 'eslint-plugin-storybook'
import tseslint from 'typescript-eslint'
import { rules as localRules } from './eslint-rules/index.js'
import {
  CALL_SITES,
  FLAGS_OFF,
  PROP_NAMES,
  PROP_ORDER,
  SHARED_SHAPES,
  STORIES,
  TEXT_PROPS,
} from './eslint.components.js'

const APP_FILES = ['**/*.{js,jsx,ts,tsx}']

/**
 * The component tree every rule about a component covers.
 *
 * `componentGlobs` in `tests/guards/_source-scan.ts` is the same set for the
 * guards, and must be updated alongside: this file is plain JS loaded before
 * any transpile, so it cannot import that one.
 */
const COMPONENT_FILES = ['components/**/*.tsx', 'layouts/**/*.tsx', 'pages/**/*.tsx']

/** The library `docs/component-rules.md` governs whole, its recipes and shared types included. */
const LIBRARY_FILES = ['components/{atoms,molecules,organisms}/**/*.{ts,tsx}']

/** Declares the shapes the atoms share, so the rule that sends a prop there cannot cover it. */
const SHARED_PROPS = ['components/atoms/props.ts']

/** One object, because flat config refuses two different ones under `local`. */
const LOCAL_PLUGIN = { local: { rules: localRules } }

/**
 * The Worker entry. Vike resolves `server` only from a global config location — one every page
 * inherits — so a `server/` path warns and the file sits at the root, outside every `server/**`
 * glob below. `tests/guards/lint-scope.test.ts` holds it to the same Worker-scoped rules.
 */
const WORKER_ENTRY = '+server.ts'

const ALIAS_FILES = ['{components,hooks,layouts,lib,pages,server,tests,types}/**/*.{ts,tsx}']

/**
 * Where a Zod schema may appear. The same set as `ALIAS_FILES` today, spelled
 * again on purpose: that one names the `@/` import concern, so borrowing it
 * would let an edit there move this rule's scope silently.
 */
const SCHEMA_FILES = ['{components,hooks,layouts,lib,pages,server,tests,types}/**/*.{ts,tsx}']
const UP_A_FOLDER = {
  group: ['../*'],
  message: 'Import from outside this folder through `@/` (the repo root).',
}

const SERVER_ONLY = {
  group: ['@/server', '@/server/*'],
  message: 'server/ is server-only. Move what both sides need to lib/ or types/.',
}

const WORKER_SENTRY = {
  group: ['@sentry/*', '!@sentry/cloudflare'],
  message:
    'This runs in the Worker: import Sentry from @sentry/cloudflare, which withSentry in +server.ts initialises per request.',
}

/**
 * One owner per package: a call site imports the owner, never what it wraps
 * (`docs/stack.md`). An owner is a file, or a directory as `dir/**`.
 * ⚠ `import()` is not read, so a lazy barrel still loads its own implementation.
 */
const OWNED = [
  {
    rule: 'imports',
    entry: {
      group: ['@payloadcms/sdk'],
      message: 'Read SahajCloud through @/server/sahajcloud (docs/stack.md).',
    },
    owners: ['server/sahajcloud/payload-client.ts'],
  },
  {
    rule: 'imports',
    // A whole record claims fields its read never asked for, and each arrives `undefined`.
    entry: {
      group: ['@/types/payload/payload-types'],
      // What is not a record: a block, a select, and the config that lists the locales.
      allowImportNamePattern: '^Config$|(Block|Headings|Select)$',
      message:
        'Take the fields a read asks for from @/lib/content/records, never the whole record (lib/content/records/AGENTS.md).',
    },
    owners: ['lib/content/records/**', 'server/sahajcloud/**'],
  },
  {
    rule: 'imports',
    entry: {
      group: ['react-use-audio-player'],
      message:
        'The guided track plays through the @/hooks/audio players. A layer mixed under the voice is a bare <audio> (docs/stack.md).',
    },
    owners: ['hooks/audio/useAudioPlayer.ts'],
  },
  {
    rule: 'imports',
    entry: {
      group: ['jose'],
      message: 'A JWT is verified in @/server/live-preview (docs/stack.md).',
    },
    owners: ['server/live-preview.ts', 'server/routes/api/_testing.ts'],
  },
  {
    rule: 'imports',
    entry: {
      group: ['@unhead/schema-org'],
      message: 'Structured data is built in @/lib/seo/head-html (docs/stack.md).',
    },
    owners: ['lib/seo/head-html.ts'],
  },
  {
    rule: 'imports',
    entry: {
      group: ['@videojs/*'],
      message: 'Use the VideoPlayer molecule (docs/stack.md).',
    },
    owners: ['components/molecules/VideoPlayer/**'],
  },
  {
    rule: 'imports',
    entry: {
      group: ['@marsidev/react-turnstile', 'react-hook-form'],
      message: 'An authored form is the FormBuilder organism (docs/stack.md).',
    },
    owners: ['components/organisms/FormBuilder/FormBuilder.tsx'],
  },
  {
    rule: 'imports',
    entry: {
      group: ['tailwind-variants', 'tailwind-variants/*', 'tailwind-merge'],
      message:
        'Build a recipe with tv() from @/lib/styles/tv, which merges conflicting classes (docs/stack.md).',
    },
    owners: ['lib/styles/tv.ts'],
  },
  {
    rule: 'imports',
    entry: {
      group: ['@radix-ui/*'],
      message:
        'Use the Select and Popover atoms, or an iconOnly Button for a hint (docs/stack.md).',
    },
    owners: ['components/atoms/**'],
  },
  {
    rule: 'properties',
    entry: {
      object: 'navigator',
      property: 'clipboard',
      message: 'Copy through useClipboard in @/hooks/useClipboard (docs/stack.md).',
    },
    owners: ['hooks/useClipboard.ts'],
  },
  {
    rule: 'imports',
    // The hook only: `VikeReactProviderPageContext` from the same module is
    // what Storybook and the interaction specs mount, and it reads nothing.
    entry: {
      name: 'vike-react/usePageContext',
      importNames: ['usePageContext'],
      message:
        'It is undefined under the unit suite, which mounts no Vike provider: read the locale, the origin or the context through @/hooks/usePageContext (docs/stack.md).',
    },
    owners: ['hooks/usePageContext.ts'],
  },
  {
    rule: 'imports',
    entry: {
      group: ['@/server/sahajcloud/*'],
      message: 'A SahajCloud read comes from the @/server/sahajcloud barrel (docs/stack.md).',
    },
    // None: inside the folder the files reach each other as `./x`, which
    // UP_A_FOLDER already holds to this folder.
    owners: [],
  },
  {
    rule: 'globals',
    entry: {
      name: 'fetch',
      message:
        'A SahajCloud call is bounded in @/server/sahajcloud/fetch; a browser call to our own /api is one of three named owners (docs/stack.md).',
    },
    owners: [
      'server/sahajcloud/fetch.ts',
      'components/organisms/FormBuilder/FormBuilder.tsx',
      'components/organisms/RelatedContent/RelatedContentLoader.tsx',
      'lib/live-preview/document.tsx',
    ],
  },
  {
    rule: 'properties',
    entry: {
      object: 'Sentry',
      property: 'captureMessage',
      message:
        'A warning on a read bills one event per page view: send it through warnOnce in @/server/error-utils (docs/stack.md).',
    },
    owners: ['server/error-utils.ts', 'server/routes/api/_proxy-failure.ts'],
  },
]

// Kept alike by hand in SahajAtlasWeb, WeMeditateWeb and SahajCloud: change all three.
const owns = (owner, file) =>
  owner === file || (owner.endsWith('/**') && file?.startsWith(owner.slice(0, -2)))

// ⚠ Flat config REPLACES a rule's options per block, so every block restates each ban on its
// files: `base`, then the `OWNED` rows `file` does not own. A severity with no options KEEPS
// the earlier block's, hence `off` for an empty list.
// ⚠ `no-restricted-imports` does not see `import()`.
const ownedRules = (file, base = {}) => {
  const live = (rule) => [
    ...(base[rule] ?? []),
    ...OWNED.filter((o) => o.rule === rule && !o.owners.some((glob) => owns(glob, file))).map(
      ({ entry }) => entry,
    ),
  ]
  const list = (entries) => (entries.length ? ['error', ...entries] : 'off')
  const imports = live('imports')
  const split = { paths: imports.filter((e) => e.name), patterns: imports.filter((e) => e.group) }

  return {
    'no-restricted-imports': list(imports.length ? [split] : []),
    'no-restricted-globals': list(live('globals')),
    'no-restricted-properties': list(live('properties')),
  }
}

/** A tree's own import bans, under the owned ones. */
const tree = (file, ...imports) => ownedRules(file, { imports: [UP_A_FOLDER, ...imports] })

const SPECS = ['**/*.test.ts', '**/*.test.tsx']

/** A spec or a story may import what its subject wraps. */
const UNSHIPPED = [...SPECS, '**/*.stories.tsx']

/** The hooks Vike runs on the server, and the data loaders they call. */
const SERVER_SIDE_PAGES = ['pages/**/+data.ts', 'pages/**/+onBeforeRender.ts', 'pages/**/_*.ts']

/** What a browser can load. */
const CLIENT_FILES = [
  'components/**',
  'hooks/**',
  'layouts/**',
  'lib/**',
  'types/**',
  'pages/**',
  '.storybook/**',
]

/** The modules that load Zod, which a browser-loadable file names only as a type. */
const SCHEMA_MODULES = ['lib/{atlas,content}/responses.ts', 'lib/readable-rows.ts']

// A directory's block comes before a file's, so a file inside an owning
// directory keeps both.
const OWNER_BLOCKS = [...new Set(OWNED.flatMap(({ owners }) => owners))]
  .sort((a, b) => b.endsWith('/**') - a.endsWith('/**'))
  .map((owner) => ({
    files: [owner],
    ignores: UNSHIPPED,
    rules: tree(owner, owner.startsWith('server/') ? WORKER_SENTRY : SERVER_ONLY),
  }))

// `name`, `value` and `id` also take strings, but those are identifiers rather
// than copy, so they stay out. `alt` is handled on its own, below.
const COPY_PROPS =
  '/^(aria-label|buttonText|caption|description|heading|label|placeholder|subtitle|text|title)$/'

/** Prose, not punctuation: two consecutive ASCII letters. */
const PROSE = '/[A-Za-z]{2}/'

/** A child position a visitor reads. A `<style>` or `<script>` child is code, not copy. */
const COPY_PARENTS = [
  'JSXElement:not([openingElement.name.name=/^(script|style)$/])',
  'JSXFragment',
]

/** Every spelling of a literal string: `'x'`, and `` `x` `` with no substitution. */
const copyIn = (parent) =>
  `${parent} > Literal[value=${PROSE}], ${parent} > TemplateLiteral > TemplateElement[value.raw=${PROSE}]`

// The branch arms are not optional: `{cond && 'copy'}` and `{cond ? 'a' : 'b'}`
// are the same visible string, and the obvious way around a brace-only selector.
const BRANCHES = ['', ' > ConditionalExpression', ' > LogicalExpression']

/** The same, in a brace under `parent`, directly or in either arm of a branch. */
const copyBraced = (parent) =>
  BRANCHES.map((branch) => copyIn(`${parent} > JSXExpressionContainer${branch}`)).join(', ')

/** The same, written directly on a prop or in its brace. */
const copyOn = (prop) => {
  const attribute = `JSXAttribute[name.name=${prop}]`

  return [copyIn(attribute), copyBraced(attribute)].join(', ')
}

/**
 * Visible copy, which `tests/guards/` cannot see: its guards match source text, so none reads a
 * JSX text node or a quoted prop (#165). Every combinator is `>` and never a descendant: the key
 * inside `title={t('a.b')}` is a Literal too, just not the attribute's own child. A value a
 * selector cannot read (an identifier, a call's return) passes: this bounds spellings, not intent.
 */
const COPY = [
  {
    selector: [`JSXText[value=${PROSE}]`, ...COPY_PARENTS.map(copyBraced)].join(', '),
    message:
      "Visible text must come from SahajCloud: render t('group.key') instead of an English literal.",
  },
  {
    selector: copyOn(COPY_PROPS),
    message:
      "This prop carries copy a visitor reads: pass t('group.key') instead of an English literal.",
  },
  {
    // `alt` has a second right answer the other props do not: an image
    // that carries no meaning takes `alt=""`, as `role="presentation"`
    // and the decorative svgs do.
    selector: copyOn("'alt'"),
    message:
      'An English alt text ships untranslated: pass t(\'group.key\'), or alt="" when the image is decorative.',
  },
]

// ⚠ Flat config REPLACES this rule's options per block, so each block names every list its files
// take, and the last block matching a file decides.
const syntax = (...lists) => ['error', ...lists.flat()]

export default defineConfig([
  {
    ignores: [
      '.DS_Store',
      'logs/**',
      '*.log',
      'npm-debug.log*',
      'yarn-debug.log*',
      'yarn-error.log*',
      'lerna-debug.log*',
      '.pnpm-debug.log*',
      'report.[0-9]*.[0-9]*.[0-9]*.[0-9]*.json',
      'pids/**',
      '*.pid',
      '*.seed',
      '*.pid.lock',
      'lib-cov/**',
      'coverage/**',
      '*.lcov',
      '.nyc_output/**',
      '.grunt/**',
      'bower_components/**',
      '.lock-wscript',
      'build/Release/**',
      'build/**',
      'node_modules/**',
      'jspm_packages/**',
      'web_modules/**',
      '*.tsbuildinfo',
      '.npm/**',
      '.eslintcache',
      '.stylelintcache',
      '.rpt2_cache/**',
      '.rts2_cache_cjs/**',
      '.rts2_cache_es/**',
      '.rts2_cache_umd/**',
      '.node_repl_history',
      '*.tgz',
      '.yarn-integrity',
      '.env',
      '.env.development.local',
      '.env.test.local',
      '.env.production.local',
      '.env.local',
      '.cache/**',
      '.parcel-cache/**',
      '.next/**',
      'out/**',
      '.nuxt/**',
      'dist/**',
      '.vuepress/dist/**',
      '.temp/**',
      '.docusaurus/**',
      '.serverless/**',
      '.fusebox/**',
      '.dynamodb/**',
      '.tern-port',
      '.vscode-test/**',
      '.yarn/cache/**',
      '.yarn/unplugged/**',
      '.yarn/build-state.yml',
      '.yarn/install-state.gz',
      '.pnp.*',
      '.wrangler/**',
      '.vercel/**',
      '.env.sentry-build-plugin',
      '.cdk.staging/**',
      'cdk.out/**',
      // Generated by `pnpm types:cms` with its own `/* eslint-disable */`, which
      // `--fix` would strip as unused once .prettierignore skips the file.
      'types/payload/payload-types.ts',
      // A byte-for-byte `contractSync` copy of SahajCloud's file, linted there.
      'lib/live-preview/translation-preview.ts',
      // A byte-for-byte copy of SahajAtlasWeb's own, linted there: the component rules' lint.
      'eslint.components.js',
      // Claude Code checks out whole worktrees under `.claude/worktrees/`, which
      // ESLint, unlike Prettier, does not learn from .gitignore: `eslint .`
      // would fail on another branch's warnings and `--fix` would rewrite it.
      '.claude/**',
    ],
  },
  // `extends`, not a spread: the plugin's config carries no `files` of its own,
  // and spreading it would silently drop every rule the day it ships an array.
  { files: APP_FILES, extends: [reactPlugin.configs['recommended-typescript']] },
  prettierConfig,
  {
    files: APP_FILES,
    languageOptions: {
      ecmaVersion: 2021,
      sourceType: 'module',
      parser: tseslint.parser,
      parserOptions: {
        ecmaFeatures: {
          jsx: true,
        },
      },
      globals: {
        ...globals.es2021,
        ...globals.node,
      },
    },
    plugins: {
      '@typescript-eslint': tseslint.plugin,
      '@stylistic': stylistic,
      perfectionist,
      prettier,
    },
    rules: {
      // A `console.log` of the Mapbox token once shipped in a component
      // (#105). `error` and `warn` stay allowed: they report a real failure to
      // whoever opens the console.
      'no-console': ['error', { allow: ['error', 'warn'] }],
      'prettier/prettier': 'warn',
      'no-unused-vars': 'off',
      '@typescript-eslint/no-unused-vars': [
        'warn',
        {
          args: 'after-used',
          ignoreRestSiblings: false,
          argsIgnorePattern: '^_.*?$',
        },
      ],
      // Severity parity with the rules the old recommended set carried as
      // errors. `tsc --noEmit` covers its `jsx-no-duplicate-props` (TS17001)
      // and `no-unknown-property` (TS2322); nothing covers these.
      '@eslint-react/dom-no-unsafe-target-blank': 'error',
      '@eslint-react/jsx-no-comment-textnodes': 'error',
      '@eslint-react/jsx-no-children-prop': 'error',
      '@eslint-react/no-missing-component-display-name': 'error',
      // These five are the React 18 idioms React 19 replaced outright: every
      // site is gone, the replacement is mechanical, and a new one is always a
      // mistake rather than a judgement (#250).
      '@eslint-react/no-forward-ref': 'error',
      '@eslint-react/no-use-context': 'error',
      '@eslint-react/no-context-provider': 'error',
      '@eslint-react/naming-convention-ref-name': 'error',
      '@eslint-react/use-state': 'error',
      // These three are judgements rather than mechanical replacements, so an
      // `error` does force a new author to either change the code or write a
      // disable carrying a reason. That is the point: every site in the repo
      // has had that call made once (#250).
      '@eslint-react/no-array-index-key': 'error',
      '@eslint-react/set-state-in-effect': 'error',
      '@eslint-react/exhaustive-deps': 'error',
      '@stylistic/jsx-self-closing-comp': 'warn',
      // The groups reproduce the previous rule's `reservedFirst`,
      // `shorthandFirst` and `callbacksLast`, and `ignoreCase: false` its
      // case-sensitive order. Drop them and the repo's prop order changes.
      'perfectionist/sort-jsx-props': [
        'warn',
        {
          ignoreCase: false,
          groups: ['reserved', 'shorthand-prop', 'unknown', 'callback'],
          customGroups: [
            {
              groupName: 'reserved',
              elementNamePattern: '^(children|dangerouslySetInnerHTML|key|ref)$',
            },
            { groupName: 'callback', elementNamePattern: '^on[A-Z]' },
          ],
        },
      ],
      'padding-line-between-statements': [
        'warn',
        { blankLine: 'always', prev: '*', next: 'return' },
        { blankLine: 'always', prev: ['const', 'let', 'var'], next: '*' },
        {
          blankLine: 'any',
          prev: ['const', 'let', 'var'],
          next: ['const', 'let', 'var'],
        },
      ],
    },
  },
  // A rule wrong about a whole file is turned off here, scoped by `files`, so
  // the reason is stated once. A rule wrong about one site is disabled where
  // that site is, so its reason sits beside the code it is about. Neither is
  // ever turned off repo-wide.
  {
    // The Effect already sets a `cancelled` flag its cleanup flips, so nothing
    // is stored after unmount and the rule is not reporting a leak. An
    // AbortController would additionally cancel the request in flight, which
    // is a separate improvement rather than this fix.
    files: ['components/organisms/RelatedContent/RelatedContentLoader.tsx'],
    rules: { '@eslint-react/web-api-no-leaked-fetch': 'off' },
  },
  {
    // `new Date().getFullYear()` for a copyright year. Impure, with no
    // consequence a reader could see.
    files: ['layouts/LayoutChrome.tsx'],
    rules: { '@eslint-react/purity': 'off' },
  },
  {
    // A story's filler list — `Array.from({ length: 5 })` scrolled under a
    // sticky header — is never the product concern the rule is about, and the
    // next story author would leave the warning rather than re-make the call.
    files: ['**/*.stories.tsx'],
    rules: { '@eslint-react/no-array-index-key': 'off' },
  },
  {
    // Here a `javascript:` URL is the input under test: these files assert
    // that `Link`, and the atoms that delegate to it, refuse one. Flagging them
    // flags the proof that the gate works.
    files: ['components/atoms/Link/Link.test.tsx', 'components/atoms/Link/Link.stories.tsx'],
    rules: { '@eslint-react/dom-no-script-url': 'off' },
  },
  {
    files: COMPONENT_FILES,
    // A tree that is not visitor copy at all goes here: `pages/sentry/**` is a
    // developer's error-trigger page. Scoping it out, not disabling the rule in
    // the file, keeps a later `no-restricted-syntax` rule enforced there — the
    // shared-id problem the `local` rules below are named to escape.
    ignores: ['**/*.stories.tsx', '**/*.test.tsx', 'components/storybook/**', 'pages/sentry/**'],
    rules: { 'no-restricted-syntax': syntax(COPY, CALL_SITES, PROP_NAMES, FLAGS_OFF) },
  },
  {
    files: LIBRARY_FILES,
    ignores: UNSHIPPED,
    rules: {
      'no-restricted-syntax': syntax(
        COPY,
        CALL_SITES,
        PROP_NAMES,
        TEXT_PROPS,
        SHARED_SHAPES,
        FLAGS_OFF,
      ),
    },
  },
  {
    files: SHARED_PROPS,
    rules: { 'no-restricted-syntax': syntax(PROP_NAMES, TEXT_PROPS, FLAGS_OFF) },
  },
  {
    // A story's own words are fixture copy, so it takes no copy rule.
    files: ['**/*.stories.tsx'],
    rules: { 'no-restricted-syntax': syntax(CALL_SITES, STORIES) },
  },
  {
    // Sorted on save, so nobody orders a props type by hand (`docs/component-rules.md`).
    files: [...COMPONENT_FILES, ...LIBRARY_FILES],
    rules: {
      'perfectionist/sort-object-types': ['warn', ...PROP_ORDER],
      'perfectionist/sort-interfaces': ['warn', ...PROP_ORDER],
    },
  },
  {
    // The repo's own rules, each with an id of its own (`eslint-rules/`). A
    // block of their own is what that buys: `no-restricted-syntax` above is one
    // id, so a second block naming it would replace the copy selectors instead
    // of adding to them, and these rules would inherit that block's `ignores`
    // and every `eslint-disable no-restricted-syntax` region written for copy.
    files: COMPONENT_FILES,
    // Both supply their own fixture copy, as `sourceFiles` does for the guards.
    ignores: ['**/*.stories.tsx', '**/*.test.tsx'],
    plugins: LOCAL_PLUGIN,
    rules: {
      'local/image-aspect-ratio': 'error',
      'local/img-loading': 'error',
    },
  },
  {
    // COMPONENT_FILES above reaches no `.ts` file and not `server/`, where
    // every Zod schema lives today, so this rule carries its own scope. No
    // `ignores`: a schema in a story or a spec is still a schema, and a
    // `.refine()` worth keeping takes an `eslint-disable` naming why.
    files: SCHEMA_FILES,
    plugins: LOCAL_PLUGIN,
    rules: { 'local/no-zod-refine': 'error' },
  },
  {
    // Wherever an effect can be written. A story or a spec never reaches the
    // Worker bundle, so neither is in scope.
    files: [...COMPONENT_FILES, 'hooks/**/*.{ts,tsx}'],
    ignores: ['**/*.stories.tsx', '**/*.test.ts', '**/*.test.tsx'],
    plugins: LOCAL_PLUGIN,
    rules: { 'local/no-import-in-effect': 'error' },
  },
  {
    // The Worker is the only side that stamps a response. `cache-headers.ts`
    // owns the two values; a spec asserting one is pinning it, not writing it.
    files: ['server/**', WORKER_ENTRY],
    ignores: ['server/cache-headers.ts', ...SPECS],
    plugins: LOCAL_PLUGIN,
    rules: { 'local/no-cache-lifetime': 'error' },
  },
  {
    // Wherever a className is authored. The owner is a CSS utility, so no file
    // here is one; a spec asserting a ring class is pinning it, not writing it.
    // A story is in scope — it ships to design.wemeditate.com.
    files: COMPONENT_FILES,
    ignores: SPECS,
    plugins: LOCAL_PLUGIN,
    rules: { 'local/no-focus-ring': 'error' },
  },
  {
    // Vike's userland is the whole repo root, so a new top-level directory is
    // covered the day it appears. A `.d.ts` reaches no module graph, and
    // vitest and Storybook load no Vike plugin — which is why the suite could not
    // have caught the two dead guards this rule exists for.
    files: ['**/*.{ts,tsx}'],
    ignores: ['**/*.d.ts', ...UNSHIPPED],
    plugins: LOCAL_PLUGIN,
    rules: { 'local/no-bare-import-meta-env': 'error' },
  },
  // Nothing in the next two blocks reaches a visitor's console. Naming the
  // exceptions rather than the covered tree is deliberate — a new top-level
  // directory is covered the day it appears. Stories are not among them: they
  // ship to design.wemeditate.com, so a story's log carries its own disable.
  {
    // A script's log is its output, read in a CI step's log or a terminal.
    files: ['scripts/**'],
    rules: {
      'no-console': 'off',
    },
  },
  {
    // A test is where someone debugging reaches for a log first: a warning
    // while they do, and `--max-warnings 0` stops it landing.
    files: ['tests/**', '**/*.test.ts', '**/*.test.tsx'],
    rules: {
      'no-console': 'warn',
    },
  },
  // An import leaves its folder through `@/` (the repo root, see tsconfig.json),
  // so a file moves without its imports changing. Scripts and configs run
  // under plain Node, which knows no alias, so they keep relative paths.
  {
    files: ALIAS_FILES,
    rules: { 'no-restricted-imports': ['error', { patterns: [UP_A_FOLDER] }] },
  },
  // ⚠ What a browser can load reads nothing from server/, types included: the
  // shared parts live in lib/ and types/. Only the hooks Vike runs on the
  // server, and the data loaders they call, may reach into it.
  {
    files: CLIENT_FILES,
    ignores: [...SERVER_SIDE_PAGES, ...SPECS],
    rules: { 'no-restricted-imports': ['error', { patterns: [UP_A_FOLDER, SERVER_ONLY] }] },
  },
  // Shipped code, a tree at a time, each with the owned packages on top of its
  // own bans. Then one block per owner.
  {
    files: CLIENT_FILES,
    ignores: [...SERVER_SIDE_PAGES, ...UNSHIPPED],
    rules: tree(undefined, SERVER_ONLY),
  },
  {
    files: SERVER_SIDE_PAGES,
    ignores: SPECS,
    rules: tree(),
  },
  {
    files: ['server/**', WORKER_ENTRY],
    ignores: SPECS,
    rules: tree(undefined, WORKER_SENTRY),
  },
  ...OWNER_BLOCKS,
  {
    // Its own rule id: the core rule's options are replaced per block, so this would be lost there.
    files: CLIENT_FILES,
    ignores: [...SERVER_SIDE_PAGES, ...UNSHIPPED, ...SCHEMA_MODULES],
    rules: {
      '@typescript-eslint/no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['zod', 'zod/*', '**/responses', '**/readable-rows'],
              allowTypeImports: true,
              message:
                'Zod must not reach the browser: use `import type` (docs/rules/zod-validation.md).',
            },
          ],
        },
      ],
    },
  },
  // Storybook's own rules for a story file: a default export, a story that can be indexed, no
  // import from a renderer package the framework already re-exports.
  ...storybook.configs['flat/recommended'],
])
