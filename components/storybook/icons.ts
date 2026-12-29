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
export const ICONS = {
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
}

/** The one glyph that is ours: the spinning ring a busy control draws. */
const OUR_ICONS = { SpinnerGlyph }

/** Every glyph the library offers, by name. */
export const ALL_ICONS: Record<string, IconType> = { ...ICONS, ...OUR_ICONS }
