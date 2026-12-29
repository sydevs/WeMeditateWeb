// The icons the app renders: the Foundations page's gallery, and the choices every `icon` control
// offers (`.storybook/prop-controls.ts`).

import {
  Check,
  ChevronDown,
  CircleAlert,
  Clipboard,
  Code,
  FastForward,
  Music,
  Pause,
  Play,
  Repeat,
  Rewind,
  Volume2,
  VolumeX,
} from 'lucide-react'

import { SpinnerGlyph } from '@/components/atoms/Icons'
import type { IconType } from '@/components/atoms/props'

/**
 * Lucide's, by the name the app imports. An icon earns its row by being used, never by existing:
 * `tests/guards/story-icons.test.ts` fails on a used glyph that is missing and on a listed one
 * nothing uses.
 */
export const ICONS = [
  { name: 'Check', Icon: Check },
  { name: 'ChevronDown', Icon: ChevronDown },
  { name: 'CircleAlert', Icon: CircleAlert },
  { name: 'Clipboard', Icon: Clipboard },
  { name: 'Code', Icon: Code },
  { name: 'FastForward', Icon: FastForward },
  { name: 'Music', Icon: Music },
  { name: 'Pause', Icon: Pause },
  { name: 'Play', Icon: Play },
  { name: 'Repeat', Icon: Repeat },
  { name: 'Rewind', Icon: Rewind },
  { name: 'Volume2', Icon: Volume2 },
  { name: 'VolumeX', Icon: VolumeX },
] as const

/** The one glyph that is ours: the spinning ring a busy control draws. */
export const OUR_ICONS: { name: string; Icon: IconType }[] = [
  { name: 'SpinnerGlyph', Icon: SpinnerGlyph },
]
