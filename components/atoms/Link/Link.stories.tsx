import type { Story, StoryDefault } from '@ladle/react'

import { StoryWrapper, StorySection } from '@/components/ladle'

import { Link } from './Link'

export default {
  title: 'Atoms',
} satisfies StoryDefault

const locales = [
  { locale: 'en', title: 'English — /meditations' },
  { locale: 'es', title: 'Spanish — /es/meditations' },
  { locale: 'fr', title: 'French — /fr/meditations' },
] as const

/**
 * Link — every anchor on the site. It prefixes the locale, opens an external link in a new tab,
 * and refuses an unsafe scheme.
 */
export const Default: Story = () => (
  <StoryWrapper>
    <StorySection
      description="`default` underlines on hover, `primary` is medium weight, and `unstyled` leaves every class to the caller."
      title="Variants"
    >
      <div className="flex flex-wrap items-center gap-4">
        <Link href="#">Default</Link>
        <Link href="#" variant="primary">
          Primary
        </Link>
        <Link className="underline" href="#" variant="unstyled">
          Unstyled
        </Link>
      </div>
    </StorySection>

    <StorySection
      description="The same variants, lightened by the dark surface's tokens."
      surface="dark"
      title="Variants (dark surface)"
    >
      <div className="flex flex-wrap items-center gap-4">
        <Link href="#">Default</Link>
        <Link href="#" variant="primary">
          Primary
        </Link>
      </div>
    </StorySection>

    <StorySection
      description="An `external` link says it opens a new tab, in text only a screen reader reads. Where the caller passes an `aria-label`, the warning joins that label."
      title="External (new tab)"
    >
      <div className="flex flex-wrap items-center gap-4">
        <Link external href="https://example.com">
          Opens in a new tab
        </Link>
        <Link external aria-label="Our GitHub" href="https://example.com">
          With its own label
        </Link>
      </div>
    </StorySection>

    <StorySection
      description="A site path takes the locale's prefix; English has none. An external URL and an #anchor are never prefixed."
      title="Locales"
    >
      <div className="flex flex-wrap gap-8">
        {locales.map(({ locale, title }) => (
          <StorySection key={locale} title={title} variant="subsection">
            <Link href="/meditations" locale={locale}>
              Meditations
            </Link>
          </StorySection>
        ))}
      </div>
    </StorySection>

    <StorySection
      description="Link is the scheme gate for every href the site did not author. A `javascript:` URL renders its words with no href; the rest pass unchanged."
      title="Refused schemes"
    >
      <div className="flex flex-wrap items-center gap-4">
        <Link href="javascript:alert(1)">javascript:</Link>
        <Link href="mailto:hello@example.com">mailto:</Link>
        <Link href="tel:+1234567890">tel:</Link>
      </div>
    </StorySection>

    <div />
  </StoryWrapper>
)

Default.storyName = 'Link'
