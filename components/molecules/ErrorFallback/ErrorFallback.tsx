import { House, RotateCw } from 'lucide-react'
import { Alert, Button, Glyph, Link } from '@/components/atoms'
import { detectErrorType, ErrorType } from '@/lib/errors/error-type'
import { isSafeHttpUrl } from '@/lib/urls/urls'
import { errorMessageKey, errorTitleKey } from '@/lib/errors/error-keys'
import { useT } from '@/hooks/useT'

export interface ErrorFallbackProps {
  /** What was thrown. Its kind picks the wording, unless `errorType` names it. */
  error: Error

  /** Override automatic error classification. Use it when the caller knows the error category, for example a 404 route, and does not want to rely on message-based detection. */
  errorType?: ErrorType

  /** What Try Again runs, to clear the error and render the page again. */
  resetError?: () => void

  /** Optional URL to external status page, shown for server errors. Must be an http(s) URL — other schemes are ignored. */
  statusPageUrl?: string

  /** Shows the technical details under the message, for a developer. */
  detailed?: boolean
}

/**
 * The screen that replaces a page, or a part of one, that failed to load or render. The kind of
 * error picks the title and the sentence; Try Again and Back to Home are the same for all. The
 * error page and the app's error boundary both use it, so reach for it before writing a message
 * of your own. Pass `detailed` in development only (`import.meta.env.DEV`).
 */
export function ErrorFallback({
  error,
  errorType,
  resetError = () => window.location.reload(),
  detailed = false,
  statusPageUrl,
}: ErrorFallbackProps) {
  const t = useT()
  const resolvedType = errorType ?? detectErrorType(error)
  const showStatusLink =
    resolvedType === ErrorType.SERVER && !!statusPageUrl && isSafeHttpUrl(statusPageUrl)
  const isClient = resolvedType === ErrorType.CLIENT
  // The banner's own text colour and size, which a control variant would otherwise repaint.
  const wayOutText = `text-small-strong ${isClient ? 'text-brand hover:text-brand' : 'text-error hover:text-error'}`
  const tryAgain = (
    <Button
      key="try-again"
      className={`${wayOutText} icon:text-[1rem]`}
      icon={RotateCw}
      variant="link"
      onClick={resetError}
    >
      {t('errors.general.try_again')}
    </Button>
  )
  const backToHome = (
    <Link key="back-to-home" className={wayOutText} href="/" variant="link">
      <Glyph className="text-[1rem]" icon={House} />
      {t('errors.general.back_to_home')}
    </Link>
  )
  // A page that is missing or refused does not come back on a reload, so Try Again goes second
  // there: the first way out offered is the one that can help.
  const waysOut = isClient ? [backToHome, tryAgain] : [tryAgain, backToHome]

  return (
    // `data-error` is how the preview smoke suite tells an error page from a
    // healthy one. A structural marker, so an editor rewording a title in
    // SahajCloud's admin can neither redden a healthy preview nor quietly stop
    // the suite detecting a broken one (tests/smoke/_helpers/preview.ts).
    <div data-error={resolvedType}>
      <Alert
        // Both the title and the body come from the same resolved category, so a
        // 404 can no longer show the UNKNOWN body under "Content Not Found".
        description={t(errorMessageKey(resolvedType))}
        headingLevel={1}
        status={isClient ? 'notice' : 'failure'}
        title={t(errorTitleKey(resolvedType))}
      >
        {showStatusLink && (
          <p>
            {t.rich('errors.general.status_page_hint', {
              link: (
                <Link key="status-page" external className="underline" href={statusPageUrl}>
                  {t('errors.general.status_page_link')}
                </Link>
              ),
            })}
          </p>
        )}

        {/* eslint-disable no-restricted-syntax -- both call sites pass detailed={import.meta.env.DEV}, so this panel is a developer's, never a visitor's */}
        {detailed && (
          <details>
            <summary>Technical Details</summary>
            <p>
              <strong>Error Type:</strong> {resolvedType}
            </p>
            <p>
              <strong>Error Message:</strong> {error.message}
            </p>
          </details>
        )}
        {/* eslint-enable no-restricted-syntax */}

        {/* The touch gap keeps one way out's 44px tap area off the next. */}
        <div className="mt-2 flex flex-col items-start gap-1.5 pointer-coarse:mt-4 pointer-coarse:gap-7">
          {waysOut}
        </div>
      </Alert>
    </div>
  )
}
