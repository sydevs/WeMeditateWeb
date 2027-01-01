// The icons the app renders: the Foundations page's gallery, and the choices every `icon` control
// offers (`.storybook/prop-controls.ts`).

import {
  Check,
  ChevronDown,
  ChevronRight,
  CircleAlert,
  CircleCheck,
  Clipboard,
  Code,
  FastForward,
  Info,
  Music,
  Pause,
  Play,
  Repeat,
  Rewind,
  RotateCw,
  Volume2,
  VolumeX,
} from 'lucide-react'

import { SpinnerGlyph } from '@/components/atoms/Icons'
import type { IconType } from '@/components/atoms/props'

/**
 * Every glyph the library offers, by the name the app imports: Lucide's, and `SpinnerGlyph`, the
 * one that is ours. A glyph earns its row by being used, never by existing —
 * `tests/guards/story-icons.test.ts` fails on a used Lucide glyph that is missing and on a listed
 * one nothing uses.
 */
export const ALL_ICONS: Record<string, IconType> = {
  Check,
  ChevronDown,
  ChevronRight,
  CircleAlert,
  CircleCheck,
  Clipboard,
  Code,
  FastForward,
  Info,
  Music,
  Pause,
  Play,
  Repeat,
  Rewind,
  RotateCw,
  SpinnerGlyph,
  Volume2,
  VolumeX,
}
