import { useMemo, useState } from 'react'
import { Turnstile } from '@marsidev/react-turnstile'
import { Controller, useForm, type Control, type UseFormRegister } from 'react-hook-form'
import { Input } from '@/components/atoms/form/Input'
import { Textarea } from '@/components/atoms/form/Textarea'
import { Select, SelectItem } from '@/components/atoms/form/Select'
import { Checkbox } from '@/components/atoms/form/Checkbox'
import { Button } from '@/components/atoms/Button'
import { FieldLabel, FormField, type FieldControlProps } from '@/components/molecules/FormField'
import { RichText } from '@/components/organisms/RichText/RichText'
import { useT } from '@/hooks/useT'
import { useLocale, useOptionalPageContext } from '@/hooks/usePageContext'
import { countryOptions } from '@/lib/forms/countries'
import { submissionBody, SUBMISSION_PATH, TURNSTILE_TOKEN_HEADER } from '@/lib/forms/submissions'
import { isSafeNavigationUrl, normalizeContentPath } from '@/lib/urls/urls'
import type { EmbeddedForm } from '@/types/sahajcloud'

/** One entry of the plugin's authored field list. */
type AuthoredField = NonNullable<EmbeddedForm['fields']>[number]

/** One that asks for an answer, which a `message` does not. */
type AnswerField = Exclude<AuthoredField, { blockType: 'message' }>

type SelectField = Extract<AnswerField, { blockType: 'select' | 'country' }>

type Answers = Record<string, string | boolean | number>

export interface FormBuilderProps {
  /** The authored `forms` document, populated by the page read. */
  form: EmbeddedForm

  /**
   * The Turnstile **site** key. Unset, no captcha renders and SahajCloud refuses
   * the submission — which is the honest outcome of an unconfigured site.
   * @default import.meta.env.PUBLIC__TURNSTILE_SITE_KEY
   */
  siteKey?: string
}

const FIELD_GRID_COLUMNS = 12

/**
 * The authored percentage width, as a column span in the fields grid.
 *
 * ⚠ **The class is interpolated, so the scanner never sees it.**
 * `@source inline("sm:col-span-{1..12}")` in `layouts/tailwind.css` is what
 * emits the CSS; without that line every field silently renders full width.
 *
 * Mobile-first: the grid is one column below `sm`, so the span applies only
 * once there is room for it.
 */
function fieldSpanClass(width?: number | null): string {
  if (width == null || !Number.isFinite(width)) {
    return `sm:col-span-${FIELD_GRID_COLUMNS}`
  }
  const span = Math.round((width / 100) * FIELD_GRID_COLUMNS)

  return `sm:col-span-${Math.min(FIELD_GRID_COLUMNS, Math.max(1, span))}`
}

/** The validation an authored field asks for, as react-hook-form takes it. */
function useRules(field: AnswerField) {
  const t = useT()

  return {
    required: field.required
      ? t('forms.general.field_required', { field: field.label ?? field.name })
      : false,
  }
}

/**
 * A `select`, or a `country` listed in the visitor's language. Radix owns the
 * control, so react-hook-form holds it through a `Controller`.
 */
function SelectControl({
  field,
  control,
  wiring,
}: {
  field: SelectField
  control: Control<Answers>
  wiring: FieldControlProps
}) {
  const t = useT()
  const locale = useLocale()
  const rules = useRules(field)
  const authored = field.blockType === 'select' ? field : undefined
  const options = useMemo(
    // A live preview sends an option before its value is typed, and Radix
    // throws on an empty one.
    () =>
      authored ? (authored.options ?? []).filter(({ value }) => value) : countryOptions(locale),
    [authored, locale],
  )

  return (
    <Controller
      control={control}
      defaultValue={authored?.defaultValue ?? ''}
      name={field.name}
      render={({ field: { ref, value, onBlur, onChange } }) => (
        <Select
          {...wiring}
          ref={ref}
          placeholder={authored?.placeholder || t('forms.general.select_placeholder')}
          value={String(value)}
          onBlur={onBlur}
          onValueChange={onChange}
        >
          {options.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </Select>
      )}
      rules={rules}
    />
  )
}

/** The control for one authored field. */
function FieldControl({
  field,
  control,
  register,
  wiring,
}: {
  field: AnswerField
  control: Control<Answers>
  register: UseFormRegister<Answers>
  wiring: FieldControlProps
}) {
  const rules = useRules(field)

  switch (field.blockType) {
    case 'select':
    case 'country':
      return <SelectControl control={control} field={field} wiring={wiring} />

    case 'checkbox':
      return (
        <Checkbox
          {...wiring}
          {...register(field.name, rules)}
          defaultChecked={field.defaultValue === true}
        >
          <FieldLabel optional={!field.required}>{field.label ?? field.name}</FieldLabel>
        </Checkbox>
      )

    // The plugin's own list covers only the United States, so this stays typed.
    case 'state':
      return <Input {...wiring} {...register(field.name, rules)} type="text" />

    case 'textarea':
      return (
        <Textarea
          {...wiring}
          {...register(field.name, rules)}
          defaultValue={field.defaultValue ?? undefined}
          rows={4}
        />
      )

    default:
      return (
        <Input
          {...wiring}
          {...register(field.name, rules)}
          defaultValue={('defaultValue' in field ? field.defaultValue : null) ?? undefined}
          step={field.blockType === 'number' ? 'any' : undefined}
          type={field.blockType}
        />
      )
  }
}

/**
 * Renders an authored form and submits it to the unified intake.
 *
 * It takes the `forms` document the page read returns, so there is no second
 * shape to keep in step: the plugin's field list, its localized labels, its
 * percentage widths and its Lexical blocks all render from the document
 * itself. The RichText `relationship` converter renders this for a `forms`
 * node embedded in page content.
 *
 * **Every refusal shows one message, and re-challenges.** The intake
 * distinguishes a failed captcha from a disposable address from a key the form
 * never declared, but this site has one SahajCloud-owned string for a failed send
 * (`forms.general.submit_error`) and a translation cannot be invented here —
 * the keys come from the SahajCloud schema. Re-challenging regardless is deliberate
 * too: see `SubmissionResult` in `lib/forms/submissions.ts`.
 *
 * ⚠ **This server-renders, and its libraries are in the Worker on purpose.**
 * `RichText` renders on every page, so `react-hook-form` and
 * `@marsidev/react-turnstile` reach every route's chunk and `dist/server`
 * (2.53 MB → 2.63 MB, measured). Fields that a crawler and a reader on a slow
 * connection both get were judged worth that, so do not put this back behind
 * `ClientOnly` and `React.lazy` to reclaim it.
 */
export function FormBuilder({
  form,
  siteKey = import.meta.env.PUBLIC__TURNSTILE_SITE_KEY,
}: FormBuilderProps) {
  const t = useT()
  const locale = useLocale()
  // The page this form sits on, from the same object the locale comes from, so
  // the two `submissionData` pairs cannot disagree. Spelled the way every
  // other consumer spells a path — `urlPathname` still carries
  // `+onBeforeRoute`'s `/index` for the home page.
  const path = normalizeContentPath(useOptionalPageContext()?.urlPathname)
  const [isSubmitted, setIsSubmitted] = useState(false)
  const [formError, setFormError] = useState('')
  const [token, setToken] = useState<string | null>(null)
  // Bumped on every refusal, and used as the widget's key: a Turnstile token
  // is single-use, so a second attempt needs a fresh widget rather than the
  // spent token the first attempt sent.
  const [attempt, setAttempt] = useState(0)

  const {
    control,
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<Answers>({ mode: 'onSubmit' })

  const fields = form.fields ?? []

  // ⚠ The scheme is checked here, and nowhere else on the path. The URL is
  // assigned to `window.location.href`, so an authored `javascript:` value
  // would run in our origin on every successful submission.
  // `forms.redirect.url` is a plain SahajCloud text field with no upstream
  // validation. A refused URL simply leaves the form showing its confirmation
  // message instead.
  const redirectUrl = form.confirmationType === 'redirect' ? form.redirect?.url : undefined
  const redirect = redirectUrl && isSafeNavigationUrl(redirectUrl) ? redirectUrl : undefined

  /** Every failure looks the same to the visitor, and costs a fresh challenge. */
  const refuse = () => {
    setToken(null)
    setAttempt((previous) => previous + 1)
    setFormError(t('forms.general.submit_error'))
  }

  const onSubmit = async (answers: Answers) => {
    setFormError('')

    let response: Response

    try {
      response = await fetch(SUBMISSION_PATH, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { [TURNSTILE_TOKEN_HEADER]: token } : {}),
        },
        body: JSON.stringify(submissionBody({ form, answers, locale, path })),
      })
    } catch {
      // A dropped connection may still have reached SahajCloud and spent the
      // token, so this re-challenges like any other failure.
      return refuse()
    }

    if (!response.ok) return refuse()

    setIsSubmitted(true)

    if (redirect) {
      // Small delay to allow user to see the submission happened
      setTimeout(() => {
        window.location.href = redirect
      }, 300)
    }
  }

  // A form with no fields renders nothing, the way every other embedded
  // document degrades rather than showing an empty shell.
  if (fields.length === 0) return null

  if (isSubmitted && !redirect) {
    return (
      <div
        aria-live="polite"
        className="p-6 sm:p-8 bg-teal-50 rounded-lg text-center"
        role="status"
      >
        <h3 className="text-lg sm:text-xl font-semibold text-gray-900 mb-2">
          {t('forms.general.thank_you')}
        </h3>
        {form.confirmationMessage ? (
          <RichText
            className="text-sm sm:text-base text-gray-700"
            content={form.confirmationMessage}
          />
        ) : (
          <p className="text-sm sm:text-base text-gray-700">{t('forms.general.submitted')}</p>
        )}
      </div>
    )
  }

  return (
    <div>
      {form.title && (
        <h2 className="text-xl sm:text-2xl font-semibold text-gray-900 mb-6 sm:mb-8">
          {form.title}
        </h2>
      )}

      <form noValidate onSubmit={handleSubmit(onSubmit)}>
        {formError && (
          <div
            aria-live="assertive"
            className="mb-6 p-4 bg-error/10 border border-error rounded text-error text-sm"
            role="alert"
          >
            {formError}
          </div>
        )}

        {/* One column below `sm`, twelve above, so an authored width can place
            two fields side by side. */}
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-12">
          {fields.map((field) => {
            if (field.blockType === 'message') {
              // A message block carries no `name`, so the list key is its own id.
              return (
                <div key={field.id ?? 'message'} className={fieldSpanClass()}>
                  <RichText
                    className="text-sm sm:text-base text-gray-700 leading-relaxed"
                    content={field.message}
                  />
                </div>
              )
            }

            return (
              <div key={field.name} className={fieldSpanClass(field.width)}>
                <FormField
                  error={errors[field.name]?.message}
                  htmlFor={field.name}
                  // A checkbox carries its own label.
                  label={field.blockType === 'checkbox' ? undefined : (field.label ?? field.name)}
                  optional={!field.required}
                >
                  {(wiring) => (
                    <FieldControl
                      control={control}
                      field={field}
                      register={register}
                      wiring={wiring}
                    />
                  )}
                </FormField>
              </div>
            )
          })}
        </div>

        {siteKey && (
          <div className="mt-6">
            <Turnstile
              key={attempt}
              options={{ execution: 'render', theme: 'light', language: locale }}
              // A failed, expired or unreachable challenge all leave the form
              // without a token. SahajCloud refuses that submission, which is the
              // same outcome as an unsolved challenge — nothing to recover.
              siteKey={siteKey}
              // ⚠ `execution: 'render'` is what survives a client-side
              // navigation. Cloudflare's automatic scan runs once per document
              // load, and Vike swaps the page under `<main>` without reloading,
              // so a scanned widget would appear on a full load and never
              // again. This ties the challenge to this component's lifecycle.
              //
              // Cloudflare's own language default follows the *browser*, so a
              // visitor reading the Spanish site in an English browser would
              // get an English challenge mid-form. Pass the page locale.
              onError={() => setToken(null)}
              onExpire={() => setToken(null)}
              onSuccess={setToken}
            />
          </div>
        )}

        <div className="mt-8">
          <Button className="min-w-32" color="primary" isLoading={isSubmitting} type="submit">
            {form.submitButtonLabel || t('forms.general.submit')}
          </Button>
        </div>

        {isSubmitting && (
          <div aria-live="assertive" className="sr-only" role="status">
            {t('forms.a11y.submitting')}
          </div>
        )}
      </form>
    </div>
  )
}
