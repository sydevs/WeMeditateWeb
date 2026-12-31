import type { Decorator, Preview } from '@storybook/react-vite'
import type { PageContext } from 'vike/types'

import { Suspense } from 'react'
import { useArgs } from 'storybook/preview-api'
import { configure } from 'storybook/test'
import { VikeReactProviderPageContext } from 'vike-react/usePageContext'

import { ComponentPage } from './ComponentPage'
import { propArgs, propArgTypes } from './prop-controls'

import { StorySurface, SURFACES } from '@/components/storybook'
import { EN_TRANSLATIONS } from '@/lib/i18n/i18n'

import '@/layouts/fonts.css'
import '@/layouts/style.css'
import '@/layouts/tailwind.css'

// A story's script waits on lazy chunks, which a busy browser does not always deliver inside
// the library's one-second default.
configure({ asyncUtilTimeout: 5000 })

// The library is not a Vike app, so nothing else supplies these: `ClientOnly` throws without
// `isClientSide`, and a `React.lazy` wrapper suspends with no app-root boundary. It has no
// SahajCloud either, so every example reads the declared English `useT()` falls back to.
const storyPageContext = {
  isClientSide: true,
  locale: 'en',
  urlPathname: '/index',
  translations: EN_TRANSLATIONS,
} as unknown as PageContext

const withPage: Decorator = (Story, context) => {
  const { globals, parameters } = context
  const chosen = globals.backgrounds?.value as string | undefined
  // A `default…` setting (`defaultValue`) is read once, on mount, so changing one remounts the story.
  const seeds = Object.entries(context.args)
    .filter(([name]) => name.startsWith('default'))
    .map(([name, value]) => `${name}:${String(value)}`)
    .join()

  return (
    <VikeReactProviderPageContext pageContext={storyPageContext}>
      <Suspense fallback={null}>
        <StorySurface dark={chosen === 'dark'} panel={parameters.frame === 'panel'}>
          <Story key={seeds} />
        </StorySurface>
      </Suspense>
    </VikeReactProviderPageContext>
  )
}

// A setting an input reports back, beside the callback that reports it.
const BOUND = [
  ['checked', 'onChange'],
  ['value', 'onChange'],
  ['open', 'onOpenChange'],
] as const

/**
 * A `value`, `checked` or `open` a story sets follows what the component reports, so the control
 * and the component stay in step and no story wraps one in state of its own.
 */
const withBoundControls: Decorator = (Story, { args }) => {
  // eslint-disable-next-line @eslint-react/rules-of-hooks -- Storybook's hook, which a decorator may call
  const [, updateArgs] = useArgs()
  const bound: Record<string, unknown> = {}

  for (const [setting, callback] of BOUND) {
    if (!(setting in args) || callback in bound) continue

    const own: unknown = args[callback]

    bound[callback] = (next: unknown, ...rest: unknown[]) => {
      // A native field reports the event, and every other input the value itself.
      const target = (next as { target?: Record<string, unknown> } | null)?.target

      updateArgs({ [setting]: target && setting in target ? target[setting] : next })
      if (typeof own === 'function') own(next, ...rest)
    }
  }

  return <Story args={{ ...args, ...bound }} />
}

const preview: Preview = {
  // The first is innermost: the bound callbacks reach the component, inside the page's frame.
  decorators: [withBoundControls, withPage],
  argTypesEnhancers: [propArgTypes],
  argsEnhancers: [propArgs],
  // Every component gets a Docs page, generated from its own code (sydevs/SahajCloud#902).
  tags: ['autodocs'],
  parameters: {
    layout: 'centered',
    // Each setting's description shows beside its control on a story, as on the Docs page.
    // Attributes that change nothing a person can see have no control anywhere, nor has a unit
    // spec's way into a state (`initial…`), which a story reaches by its `play` script.
    controls: {
      expanded: true,
      // `class(Name)`: the scan-set guard reads the bare word as a file that authors classes.
      exclude: /^(class(Name)?|ref|id|name|dir|autoComplete|aria-.*|data-.*|initial[A-Z].*)$/,
    },
    // The two surfaces a component can sit on, in Storybook's own backgrounds menu.
    backgrounds: { options: SURFACES },
    docs: {
      page: ComponentPage,
      // The code under an example is the example with its settings filled in, never the story's
      // source: a designer copies code that works.
      source: { type: 'dynamic' },
    },
  },
}

export default preview
