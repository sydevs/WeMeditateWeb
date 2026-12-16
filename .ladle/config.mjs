/** @type {import('@ladle/react').UserConfig} */
export default {
  // Story patterns: where Ladle finds stories
  stories: 'components/**/*.stories.{js,jsx,ts,tsx}',

  // Port for Ladle dev server
  port: 61000,

  // Customize the title
  title: 'WeMeditate Component Library',

  // Enable hot module replacement
  hmr: true,

  // Base path for a production build, if you deploy one
  base: '/',

  // Use the project's Vite config
  viteConfig: '.ladle/vite.config.ts',

  // The atomic levels in build order, each alphabetical inside, as Ladle sorts
  // them. Ladle ships this function to the browser as its source text, so it
  // cannot read anything else in this module.
  storyOrder: (stories) => {
    const order = ['atoms', 'molecules', 'organisms']
    const rank = (story) => {
      const at = order.indexOf(story.split('--')[0])
      return at === -1 ? order.length : at
    }
    return stories.toSorted((a, b) => rank(a) - rank(b))
  },

  addons: {
    // The component library is light-theme only
    theme: {
      enabled: false,
      defaultState: 'light',
    },
    source: {
      enabled: false,
    },
    ladle: {
      enabled: false,
    },
    rtl: {
      enabled: false,
    },
  },
}
