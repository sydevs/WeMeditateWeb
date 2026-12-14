import type { Story, StoryDefault } from '@ladle/react'
// The ClientOnly wrapper, not the implementation: no page renders this component, so nothing
// else reads the wrapper, and `pnpm knip` would read it as dead and take the SSR barrier with
// it. `.ladle/components.tsx` supplies the pageContext and Suspense boundary it needs.
import { LocationSearch } from '.'
import { StoryWrapper, StorySection } from '@/components/ladle'

export default {
  title: 'Molecules',
} satisfies StoryDefault

/** LocationSearch component for Mapbox Search Box API with geolocation support. */
export const Default: Story = () => {
  const handleLocationSelect = (location: {
    name: string
    coordinates: { lat: number; lng: number }
  }) => {
    // eslint-disable-next-line no-console -- shows the callback's payload
    console.log('Location selected:', location)
    alert(
      `Selected: ${location.name}\nCoordinates: ${location.coordinates.lat}, ${location.coordinates.lng}`,
    )
  }

  const hasToken = !!import.meta.env.PUBLIC__MAPBOX_ACCESS_TOKEN

  return (
    <StoryWrapper>
      <StorySection
        description="This component requires a Mapbox access token set in PUBLIC__MAPBOX_ACCESS_TOKEN environment variable."
        title="API Key Status"
      >
        <div
          className={`p-6 border text-sm ${
            hasToken ? 'bg-green-50 border-green-200' : 'bg-red-50 border-red-200'
          }`}
        >
          {hasToken ? (
            <>
              <p className="font-medium text-green-900 mb-2">✓ Access Token Found</p>
              <p className="text-green-800">
                Token is loaded and component should be functional. Try typing in the search input
                below.
              </p>
            </>
          ) : (
            <>
              <p className="font-medium text-red-900 mb-2">✗ Access Token Missing</p>
              <p className="text-red-800 mb-3">Follow these steps to enable the component:</p>
              <ol className="list-decimal list-inside space-y-1 text-red-800">
                <li>Get a Mapbox access token from Mapbox account dashboard</li>
                <li>Add to .env: PUBLIC__MAPBOX_ACCESS_TOKEN=your_token_here</li>
                <li>Restart Ladle (the Vite config needs to reload)</li>
              </ol>
              <p className="mt-3 text-red-700">
                <strong>Note:</strong> The input will be disabled until a valid token is provided.
              </p>
            </>
          )}
        </div>
      </StorySection>

      <StorySection title="Default">
        <div className="max-w-md">
          <LocationSearch
            placeholder="Enter your city or address..."
            onLocationSelect={handleLocationSelect}
          />
        </div>
      </StorySection>

      <StorySection title="With Proximity Bias">
        <div className="max-w-md">
          <p className="text-sm text-gray-700 mb-3">
            Search results biased toward San Francisco (lng: -122.4194, lat: 37.7749)
          </p>
          <LocationSearch
            placeholder="Search near San Francisco..."
            proximity={{ lng: -122.4194, lat: 37.7749 }}
            onLocationSelect={handleLocationSelect}
          />
        </div>
      </StorySection>

      <StorySection inContext={true} title="Examples">
        <div className="flex flex-col gap-8">
          <StorySection title="In a Form" variant="subsection">
            <form
              className="max-w-lg space-y-4"
              onSubmit={(e) => {
                e.preventDefault()
                alert('Form submitted!')
              }}
            >
              <div>
                <label
                  className="block text-sm font-medium text-gray-700 mb-1"
                  htmlFor="event-name"
                >
                  Event Name
                </label>
                <input
                  className="w-full px-3 py-2 border border-gray-300 focus:border-teal-500 focus:outline-none"
                  id="event-name"
                  placeholder="Enter event name..."
                  type="text"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Event Location
                </label>
                <LocationSearch
                  placeholder="Search for event location..."
                  onLocationSelect={handleLocationSelect}
                />
              </div>

              <div>
                <label
                  className="block text-sm font-medium text-gray-700 mb-1"
                  htmlFor="event-date"
                >
                  Event Date
                </label>
                <input
                  className="w-full px-3 py-2 border border-gray-300 focus:border-teal-500 focus:outline-none"
                  id="event-date"
                  type="date"
                />
              </div>

              <button
                className="px-6 py-2 bg-teal-600 hover:bg-teal-700 text-white font-medium transition-colors"
                type="submit"
              >
                Create Event
              </button>
            </form>
          </StorySection>

          <StorySection title="With Custom Width" variant="subsection">
            <div className="max-w-sm">
              <p className="text-sm text-gray-700 mb-2">Using max-w-sm container</p>
              <LocationSearch
                placeholder="Constrained width..."
                onLocationSelect={handleLocationSelect}
              />
            </div>
          </StorySection>

          <StorySection title="Full Width" variant="subsection">
            <div>
              <p className="text-sm text-gray-700 mb-2">Using full width of container</p>
              <LocationSearch
                placeholder="Full width search..."
                onLocationSelect={handleLocationSelect}
              />
            </div>
          </StorySection>
        </div>
      </StorySection>

      <div />
    </StoryWrapper>
  )
}

Default.storyName = 'Location Search'
