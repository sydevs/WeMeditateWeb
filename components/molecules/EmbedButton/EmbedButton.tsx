import { Check, Clipboard, Code } from 'lucide-react'
import { Button, Popover } from '@/components/atoms'
import { useClipboard } from '@/hooks/useClipboard'
import { useT } from '@/hooks/useT'
import { useLocale } from '@/hooks/usePageContext'
import { absoluteHref } from '@/lib/urls/urls'
import { playerIframe } from '@/lib/media/embed-player'
import type { Locale } from '@/types/sahajcloud'

/**
 * Build the ready-to-paste `<iframe>` snippet for an embed path.
 *
 * The URL comes from `absoluteHref`, which spells the locale prefix the same
 * way `Link` does. The function stays pure and origin-injectable, so it is
 * unit-testable.
 */
export function buildEmbedSnippet(embedPath: string, locale: Locale, origin: string): string {
  return playerIframe(absoluteHref(origin, locale, embedPath))
}

export interface EmbedButtonProps {
  /** Locale-agnostic embed path, for example `/meditations/123/embed` or `/lectures/456/embed`. */
  embedPath: string
  /**
   * Locale for path prefixing. This falls back to the current page locale,
   * then to the default one, mirroring `Link`.
   */
  locale?: Locale
  /** Content title, used to label the popover. */
  title?: string
}

export function EmbedButton({ embedPath, locale, title }: EmbedButtonProps) {
  const t = useT()
  // The locale prop wins; otherwise the page's, or the default outside Vike.
  // `useLocale` owns the no-pageContext guard (the component library, unit tests).
  const pageLocale = useLocale()
  const resolvedLocale = locale || pageLocale

  const resolvedOrigin = typeof window !== 'undefined' ? window.location.origin : ''

  const snippet = buildEmbedSnippet(embedPath, resolvedLocale, resolvedOrigin)

  const { copy, copied } = useClipboard()

  const heading = title
    ? t('media.general.embed_title', { title })
    : t('media.general.embed_player')

  return (
    <Popover>
      <Popover.Trigger>
        <Button icon={Code} size="sm" variant="ghost">
          {t('media.general.embed')}
        </Button>
      </Popover.Trigger>
      <Popover.Content align="end" aria-label={heading} className="min-w-72">
        <div className="flex flex-col gap-3 p-4">
          <p className="text-small-strong text-strong">{heading}</p>
          <textarea
            readOnly
            aria-label={t('media.a11y.embed_code')}
            className="w-full resize-none rounded-control border border-control bg-surface-soft p-2 font-mono text-caption text-strong focus-ring"
            rows={3}
            value={snippet}
            onFocus={(event) => event.currentTarget.select()}
          />
          <Button
            color="primary"
            icon={copied ? Check : Clipboard}
            size="sm"
            onClick={() => void copy(snippet)}
          >
            {copied ? t('media.general.copied') : t('media.general.copy')}
          </Button>
        </div>
      </Popover.Content>
    </Popover>
  )
}
