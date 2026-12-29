import { describe, it, expect } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { InputField, type InputFieldProps } from './InputField'
import { Checkbox } from '@/components/atoms/form/Checkbox'
import { Input } from '@/components/atoms/form/Input'
import { enT } from '@/lib/i18n/i18n'
import { openTag } from '@/tests/_helpers/markup'

const field = (props: Partial<InputFieldProps> = {}) =>
  renderToStaticMarkup(
    <InputField label="Email" name="email" {...props}>
      <Input />
    </InputField>,
  )

const mark = enT('forms.general.optional')

describe('<InputField>', () => {
  it('names the control through its label, with no wiring at the call site', () => {
    expect(openTag(field(), 'label')).toContain('for="email"')
    expect(openTag(field(), 'input')).toContain('id="email"')
  })

  it('wires a field with no name through an id of its own', () => {
    const html = field({ name: undefined })
    const [, id] = openTag(html, 'input').match(/id="([^"]+)"/) ?? []

    expect(id).toBeTruthy()
    expect(openTag(html, 'label')).toContain(`for="${id}"`)
  })

  it('points the control at its error', () => {
    const html = field({ error: 'Required' })

    expect(html).toContain('id="email-error"')
    expect(openTag(html, 'input')).toContain('aria-describedby="email-error"')
    expect(openTag(html, 'input')).toContain('aria-invalid="true"')
  })

  it('describes nothing when there is no error', () => {
    expect(openTag(field(), 'input')).not.toContain('aria-describedby')
  })

  it('marks an optional field in words, and a required one only to a screen reader', () => {
    expect(field()).toContain(mark)
    expect(openTag(field(), 'input')).not.toContain('aria-required')
    expect(field({ required: true })).not.toContain(mark)
    expect(openTag(field({ required: true }), 'input')).toContain('aria-required="true"')
  })

  // A field with no label has nowhere to say it, so the control that labels itself does.
  it('hands the optional mark to a control that draws its own label', () => {
    const checkbox = (required: boolean) =>
      renderToStaticMarkup(
        <InputField name="terms" required={required}>
          <Checkbox>I agree</Checkbox>
        </InputField>,
      )

    expect(checkbox(false)).toContain(mark)
    expect(checkbox(true)).not.toContain(mark)
    expect(openTag(checkbox(true), 'input')).toContain('id="terms"')
  })
})
