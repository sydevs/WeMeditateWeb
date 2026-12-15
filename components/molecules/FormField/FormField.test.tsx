import { describe, it, expect } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { FormField, type FormFieldProps } from './FormField'
import { Input } from '@/components/atoms/form/Input'
import { enT } from '@/lib/i18n/i18n'
import { openTag } from '@/tests/_helpers/markup'

const field = (props: Partial<FormFieldProps> = {}) =>
  renderToStaticMarkup(
    <FormField htmlFor="email" label="Email" {...props}>
      {(control) => <Input {...control} />}
    </FormField>,
  )

describe('<FormField>', () => {
  it('names the control through its label', () => {
    expect(openTag(field(), 'label')).toContain('for="email"')
    expect(openTag(field(), 'input')).toContain('id="email"')
  })

  it('points the control at its help', () => {
    const html = field({ help: 'We never share it' })

    expect(html).toContain('id="email-help"')
    expect(openTag(html, 'input')).toContain('aria-describedby="email-help"')
  })

  it('points the control at its error, and not at the help it replaces', () => {
    const html = field({ error: 'Required', help: 'We never share it' })

    expect(html).toContain('id="email-error"')
    expect(openTag(html, 'input')).toContain('aria-describedby="email-error"')
    expect(openTag(html, 'input')).toContain('aria-invalid="true"')
    expect(html).not.toContain('email-help')
  })

  it('describes nothing when there is neither a help nor an error', () => {
    expect(openTag(field(), 'input')).not.toContain('aria-describedby')
  })

  it('marks an optional field in words, and a required one only to a screen reader', () => {
    const mark = enT('forms.general.optional')

    expect(field({ optional: true })).toContain(mark)
    expect(openTag(field({ optional: true }), 'input')).not.toContain('aria-required')
    expect(field()).not.toContain(mark)
    expect(openTag(field(), 'input')).toContain('aria-required="true"')
  })
})
