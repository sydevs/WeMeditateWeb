import { describe, it, expect } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { InputField, type InputFieldProps } from './InputField'
import { Checkbox } from '@/components/atoms/form/Checkbox'
import { Input } from '@/components/atoms/form/Input'
import { enT } from '@/lib/i18n/i18n'
import { openTag, openTags } from '@/tests/_helpers/markup'

const field = (props: Partial<InputFieldProps> = {}) =>
  renderToStaticMarkup(
    <InputField label="Email" {...props}>
      <Input />
    </InputField>,
  )

const attribute = (tag: string, name: string) => tag.match(new RegExp(`${name}="([^"]+)"`))?.[1]

const mark = enT('forms.general.optional')

describe('<InputField>', () => {
  it('names the control through its label, with no wiring at the call site', () => {
    const html = field()
    const id = attribute(openTag(html, 'input'), 'id')

    expect(id).toBeTruthy()
    expect(attribute(openTag(html, 'label'), 'for')).toBe(id)
  })

  // Two forms on one page share a field name — `RichText` places two form blocks in one
  // document — so a name-keyed id would point one label at the other form's input.
  it('gives every field an id of its own', () => {
    const html = renderToStaticMarkup(
      <>
        <InputField label="Email">
          <Input />
        </InputField>
        <InputField label="Email">
          <Input />
        </InputField>
      </>,
    )
    const ids = openTags(html, 'input').map((tag) => attribute(tag, 'id'))

    expect(ids).toHaveLength(2)
    expect(new Set(ids).size).toBe(2)
  })

  it('points the control at its error', () => {
    const html = field({ error: 'Required' })
    const describedBy = attribute(openTag(html, 'input'), 'aria-describedby')

    expect(describedBy).toBeTruthy()
    expect(attribute(openTag(html, 'p'), 'id')).toBe(describedBy)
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
        <InputField required={required}>
          <Checkbox>I agree</Checkbox>
        </InputField>,
      )

    expect(checkbox(false)).toContain(mark)
    expect(checkbox(true)).not.toContain(mark)
    expect(openTag(checkbox(true), 'input')).toContain('id=')
  })
})
