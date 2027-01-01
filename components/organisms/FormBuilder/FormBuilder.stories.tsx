import type { Meta, StoryObj } from '@storybook/react-vite'
import type { EmbeddedForm } from '@/lib/content/records/form'

import { expect, userEvent, within } from 'storybook/test'

import { FormBuilder } from '@/components/organisms/FormBuilder'
import { SUBMISSION_PATH } from '@/lib/forms/submissions'
import { enT } from '@/lib/i18n/i18n'

/** A Lexical document holding one paragraph, as the editor saves it. */
function lexical(text: string) {
  return {
    root: {
      type: 'root',
      children: [{ type: 'paragraph', version: 1, children: [{ type: 'text', version: 1, text }] }],
      direction: 'ltr' as const,
      format: '' as const,
      indent: 0,
      version: 1,
    },
  }
}

const CONFIRMATION = 'Thank you — we read every message.'

// The fixtures are `satisfies EmbeddedForm`, so they cannot drift from what the page read returns.
const contact = {
  id: 1,
  title: 'Write to us',
  actionType: 'contact',
  submitButtonLabel: 'Send message',
  confirmationType: 'message',
  confirmationMessage: lexical(CONFIRMATION),
  fields: [
    { blockType: 'text', name: 'name', label: 'Your name', required: true },
    { blockType: 'email', name: 'email', label: 'Your email', required: true },
    { blockType: 'textarea', name: 'message', label: 'Message', required: true },
  ],
} satisfies EmbeddedForm

const everyField = {
  id: 2,
  title: 'Every field type',
  actionType: 'contact',
  confirmationType: 'message',
  fields: [
    { blockType: 'text', name: 'name', label: 'Name', required: true, width: 50 },
    { blockType: 'email', name: 'email', label: 'Email', required: true, width: 50 },
    { blockType: 'country', name: 'country', label: 'Country', required: true, width: 50 },
    { blockType: 'state', name: 'state', label: 'State', width: 50 },
    {
      blockType: 'select',
      name: 'topic',
      label: 'Topic',
      required: true,
      width: 50,
      options: [
        { label: 'Classes', value: 'classes' },
        { label: 'Something else', value: 'other' },
      ],
    },
    { blockType: 'number', name: 'people', label: 'How many people?', width: 50 },
    { blockType: 'textarea', name: 'message', label: 'Message', required: true },
    { blockType: 'message', id: 'terms', message: lexical('We only write back about this.') },
    { blockType: 'checkbox', name: 'letter', label: 'Send me the monthly letter' },
  ],
} satisfies EmbeddedForm

// The library has no SahajCloud, so a story answers the form's own POST in its place. The real
// `fetch` is read once, on load: every story puts that back, and a request to anywhere else
// still goes through.
const realFetch = globalThis.fetch

const answerSubmissions = (reply: () => Promise<Response>) => () => {
  globalThis.fetch = (input, init) => {
    const url = input instanceof Request ? input.url : String(input)

    return new URL(url, location.href).pathname === SUBMISSION_PATH
      ? reply()
      : realFetch(input, init)
  }

  return () => {
    globalThis.fetch = realFetch
  }
}

// What a visitor does: fill the three questions, then press the form's own button.
const fillAndSend = async (canvasElement: HTMLElement) => {
  const canvas = within(canvasElement)

  await userEvent.type(await canvas.findByLabelText('Your name'), 'Anna Novak')
  await userEvent.type(await canvas.findByLabelText('Your email'), 'anna@example.com')
  await userEvent.type(await canvas.findByLabelText('Message'), 'Do you meet on Thursdays?')
  await userEvent.click(canvas.getByRole('button', { name: contact.submitButtonLabel }))

  return canvas
}

const meta = {
  component: FormBuilder,
  args: { form: contact },
  parameters: { frame: 'panel' },
} satisfies Meta<typeof FormBuilder>

export default meta

type Story = StoryObj<typeof meta>

/**
 * A contact form on a page, as an editor builds it in SahajCloud. The live site also draws a
 * Turnstile captcha above the button; the library has no site key, so none appears here.
 */
export const Default: Story = {}

/**
 * The nine field types an editor can enable. A field at half width shares a row with the next
 * from the `sm` breakpoint.
 */
export const EveryFieldType: Story = { args: { form: everyField } }

/**
 * Submit pressed on an empty form: each required field says so beside its own box, and nothing is
 * sent.
 */
export const ValidationErrors: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await userEvent.click(await canvas.findByRole('button', { name: contact.submitButtonLabel }))

    for (const field of ['Your name', 'Your email', 'Message']) {
      await expect(
        await canvas.findByText(enT('forms.general.field_required', { field })),
      ).toBeVisible()
    }
  },
}

/**
 * SahajCloud accepted the answers: a thank-you takes the form's place, with the editor's own
 * message.
 */
export const Sent: Story = {
  beforeEach: answerSubmissions(() => Promise.resolve(Response.json({ ok: true }))),
  play: async ({ canvasElement }) => {
    const canvas = await fillAndSend(canvasElement)

    await expect(
      await canvas.findByRole('heading', { name: enT('forms.general.thank_you') }),
    ).toBeVisible()
    await expect(canvas.getByText(CONFIRMATION)).toBeVisible()
  },
}

/** Any refusal reads the same, whatever SahajCloud said: one line above the fields. */
export const Refused: Story = {
  beforeEach: answerSubmissions(() =>
    Promise.resolve(Response.json({ ok: false, code: 'captcha_failed' }, { status: 403 })),
  ),
  play: async ({ canvasElement }) => {
    const canvas = await fillAndSend(canvasElement)

    await expect(await canvas.findByRole('alert')).toHaveTextContent(
      enT('forms.general.submit_error'),
    )
  },
}
