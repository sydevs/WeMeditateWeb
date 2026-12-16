import type { Story, StoryDefault } from '@ladle/react'
import type { EmbeddedForm } from '@/types/sahajcloud'

import { StoryWrapper, StorySection } from '@/components/ladle'

import { FormBuilder } from './FormBuilder'

import { submissionBody } from '@/lib/forms/submissions'

export default {
  title: 'Organisms',
} satisfies StoryDefault

/**
 * Cloudflare's published always-solves test site key. It never reaches a real
 * challenge, so the story can show the captcha without a configured site.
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
 * FormBuilder — a form an editor built in SahajCloud, rendered and wired to the submission route.
 * RichText puts one in place of a `forms` reference.
 *
 * Submitting posts to `/api/submissions`, which Ladle does not serve, so these forms reach the
 * error state, never the confirmation.
 */
export const Default: Story = () => (
  <StoryWrapper>
    <StorySection
      description="One renderer for both. The captcha uses Cloudflare's test key, which always solves."
      title="Variants"
    >
      <StorySection
        description="Two fields at 50% share a row from sm."
        title="Contact"
        variant="subsection"
      >
        <div className="max-w-2xl">
          <FormBuilder form={contactForm} siteKey={TEST_SITE_KEY} />
        </div>
      </StorySection>
      <StorySection
        description="Only its `actionType`, and so its delivery, differs."
        title="Subscribe"
        variant="subsection"
      >
        <div className="max-w-md">
          <FormBuilder form={subscribeForm} siteKey={TEST_SITE_KEY} />
        </div>
      </StorySection>
    </StorySection>

    <StorySection
      description="The nine SahajCloud enables. Submit it empty to see every error."
      title="Every field type"
    >
      <div className="max-w-2xl">
        <FormBuilder form={everyFieldForm} />
      </div>
    </StorySection>

    <StorySection
      description="An unconfigured site: no captcha renders, and SahajCloud refuses the submission."
      title="Without a site key"
    >
      <div className="max-w-md">
        <FormBuilder form={subscribeForm} />
      </div>
    </StorySection>

    <StorySection
      description="What the contact form posts: the answers as text pairs, the email address as its own column."
      title="Submission body"
    >
      <pre className="max-w-2xl overflow-x-auto rounded-lg bg-gray-900 p-4 text-xs text-gray-100">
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
    </StorySection>

    <div />
  </StoryWrapper>
)

Default.storyName = 'Form Builder'
