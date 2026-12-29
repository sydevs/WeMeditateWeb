import type { StorybookConfig } from '@storybook/react-vite'

/**
 * The sidebar, in the order of these entries. A component's place follows the folder its file
 * lives in — no story file declares a `title` — so the menu cannot drift from the tree
 * (sydevs/SahajCloud#902).
 *
 * Proposals are mock-ups, not components the site ships (sydevs/SahajCloud#910): read only when
 * `STORYBOOK_PROPOSALS` is set, so a normal build's sidebar and component manifest hold none.
 */
export const storyEntries = (withProposals: boolean) => [
  // Foundations, and the pages of prose, each placed by its own title.
  { directory: '../components/storybook', files: '*.@(mdx|stories.tsx)' },
  { directory: '../components/atoms', titlePrefix: 'Atoms', files: '!(form)/*.stories.tsx' },
  // The form controls, listed together while their folders stay under `atoms/form/`.
  { directory: '../components/atoms/form', titlePrefix: 'Atoms/Inputs', files: '*/*.stories.tsx' },
  { directory: '../components/molecules', titlePrefix: 'Molecules', files: '*/*.stories.tsx' },
  { directory: '../components/organisms', titlePrefix: 'Organisms', files: '*/*.stories.tsx' },
  ...(withProposals
    ? [
        {
          directory: '../components/proposals',
          titlePrefix: 'Proposals',
          files: '**/*.stories.tsx',
        },
      ]
    : []),
]

const config: StorybookConfig = {
  framework: {
    name: '@storybook/react-vite',
    options: { builder: { viteConfigPath: '.storybook/vite.config.ts' } },
  },
  stories: storyEntries(Boolean(process.env.STORYBOOK_PROPOSALS)),
  addons: ['@storybook/addon-docs', '@storybook/addon-a11y'],
  // `public/` holds the faces `layouts/fonts.css` fetches; `static/` is the crawler refusal the
  // published library answers with, which `public/` must never carry: the app ships it too.
  staticDirs: ['../public', './static'],
  core: { disableTelemetry: true },
  // The Actions tab logs callbacks as you click. A story that cares whether one fired says so
  // in its script, where a check reads it.
  features: { actions: false },
}

export default config
