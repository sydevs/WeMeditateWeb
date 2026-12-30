/** The steps each brand scale declares in `layouts/tailwind.css`; `design-tokens.test.ts` compares the two. */
export const RAMPS = {
  teal: [50, 100, 200, 300, 600, 700, 800, 900],
  coral: [100, 300, 600, 800],
  gray: [100, 200, 300, 500, 700, 800],
}

export const SEMANTIC = ['error', 'error-dark', 'error-tint'] as const
