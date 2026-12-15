import type { Story, StoryDefault } from '@ladle/react'
import { FormBuilder } from './FormBuilder'
import { submissionBody } from '@/lib/forms/submissions'
import { StoryWrapper, StorySection } from '@/components/ladle'
import type { EmbeddedForm } from '@/types/sahajcloud'

export default {
  title: 'Organisms',
} satisfies StoryDefault

/**
 * Cloudflare's published always-solves test site key. It never reaches a real
 * challenge, so the story can show the captcha gate without a configured site.
 */
const TEST_SITE_KEY = '1x00000000000000000000AA'

/** A Lexical document holding one paragraph. */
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

/** The fixtures are `satisfies EmbeddedForm`, so they cannot drift from the read. */
const contactForm = {
  id: 1,
  title: 'Write to us',
  actionType: 'contact',
  submitButtonLabel: 'Send message',
  confirmationType: 'message',
  confirmationMessage: lexical('Thank you — we read every message.'),
  fields: [
    { blockType: 'text', name: 'name', label: 'Your name', required: true, width: 50 },
    { blockType: 'email', name: 'email', label: 'Your email', required: true, width: 50 },
    { blockType: 'message', id: 'note', message: lexical('We usually reply within a week.') },
    { blockType: 'textarea', name: 'message', label: 'Message', required: true },
  ],
} satisfies EmbeddedForm

const subscribeForm = {
  id: 2,
  title: 'Monthly letter',
  actionType: 'subscribe',
  confirmationType: 'message',
  confirmationMessage: lexical('Check your inbox to confirm.'),
  fields: [{ blockType: 'email', name: 'email', label: 'Email address', required: true }],
} satisfies EmbeddedForm

/** The nine field types SahajCloud enables. */
const everyFieldForm = {
  id: 3,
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

/**
 * An authored form, rendered and wired to the unified intake.
 *
 * This is what the RichText renderer puts in place of a `forms` relationship
 * node. Submitting here posts to `/api/submissions`, which Ladle does not
 * serve — so these forms show the captcha gate and the error state, never the
 * confirmation.
 *
 * The first two forms pass Cloudflare's test key, so the captcha renders and
 * the submit button unlocks once it solves. The third passes none, which is
 * what an unconfigured site looks like: no captcha, an enabled button, and a
 * submission SahajCloud refuses.
 */
export const Default: Story = () => (
  <StoryWrapper>
    <StorySection
      description="A contact form: the answers travel as text pairs, the email address as a column. The two 50% fields pair up from sm."
      title="Basic Examples"
    >
      <div className="max-w-2xl">
        <FormBuilder form={contactForm} siteKey={TEST_SITE_KEY} />
      </div>
    </StorySection>

    <StorySection
      description="Submit it empty to see every error. A country posts its two-letter code."
      title="Every Field Type"
    >
      <div className="max-w-2xl">
        <FormBuilder form={everyFieldForm} />
      </div>
    </StorySection>

    <StorySection
      description="A subscribe form is the same renderer. Only actionType, and so delivery, differs."
      title="Variants"
    >
      <div className="max-w-md">
        <FormBuilder form={subscribeForm} siteKey={TEST_SITE_KEY} />
      </div>
    </StorySection>

    <StorySection
      description="No site key: no captcha renders, and SahajCloud refuses the submission."
      title="States"
    >
      <div className="max-w-md">
        <FormBuilder form={subscribeForm} />
      </div>
    </StorySection>

    <StorySection inContext={true} title="Examples">
      <div className="max-w-2xl">
        <h4 className="mb-2 text-sm font-semibold text-gray-900">Create body</h4>
        <pre className="max-h-96 overflow-x-auto rounded bg-gray-900 p-4 text-xs text-gray-100">
          {JSON.stringify(
            submissionBody({
              form: contactForm,
              answers: { name: 'Ada', email: 'ada@example.org', message: 'Hello' },
              locale: 'en',
              path: '/contact',
            }),
            null,
            2,
          )}
        </pre>
      </div>
    </StorySection>
  </StoryWrapper>
)

Default.storyName = 'Form Builder'
