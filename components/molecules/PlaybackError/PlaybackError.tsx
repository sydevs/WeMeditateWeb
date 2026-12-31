import { RotateCw } from 'lucide-react'
import { Alert, Button } from '@/components/atoms'
import { useT } from '@/hooks/useT'

export interface PlaybackErrorProps {
  /** Loads the audio again and plays it. */
  onRetry: () => void
  /** Extra classes for the box. */
  className?: string
}

/**
 * What an audio player shows when its audio does not load or stops part-way: what happened, and
 * Try Again. `MeditationPlayer` and `AudioPlayer` draw it themselves, so use it only in a new
 * player. For a page or a part that failed, use `ErrorFallback`.
 */
export function PlaybackError({ onRetry, className }: PlaybackErrorProps) {
  const t = useT()

  return (
    <Alert className={className} description={t('media.general.playback_failed')} status="failure">
      <Button
        className="mt-2 text-error hover:text-error icon:text-[1rem]"
        icon={RotateCw}
        size="sm"
        variant="link"
        onClick={onRetry}
      >
        {t('errors.general.try_again')}
      </Button>
    </Alert>
  )
}
