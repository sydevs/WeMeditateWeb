import type { Meta, StoryObj } from '@storybook/react-vite'

import { Image } from '@/components/atoms/Image'

const meta = {
  component: Image,
  parameters: { frame: 'panel' },
  args: {
    src: 'https://picsum.photos/seed/lake/1600/900',
    alt: 'A landscape',
    aspectRatio: 'video',
    sizes: '100vw',
    uncropped: true,
  },
} satisfies Meta<typeof Image>

export default meta

type Story = StoryObj<typeof meta>

/**
 * A picture in body copy: a rich-text upload, or the lead picture of a map page. It keeps its own
 * shape instead of being cropped.
 */
export const Default: Story = {}

/** A picture that fills a fixed box and is cropped to it, like a track's cover art in the music library. */
export const Cropped: Story = { args: { aspectRatio: 'square', uncropped: false } }

/** A track with no artwork, or an image field SahajCloud left empty: the placeholder holds the box. */
export const Missing: Story = { args: { src: '', aspectRatio: 'square', color: 'primary' } }

/** A picture that fails to load: an alert icon takes its place, and its `alt` moves to a screen reader. */
export const Failed: Story = { args: { src: '/this-image-does-not-exist.jpg' } }
