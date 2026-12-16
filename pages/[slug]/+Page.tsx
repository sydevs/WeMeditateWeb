/** The page route: every SahajCloud page, in every locale. */

import { useData } from 'vike-react/useData'
import { PageData } from './+data'
import { PageTemplate } from '@/components/templates'
import { LivePreviewDocument } from '@/lib/live-preview/document'

export function Page() {
  const { page: initialPage } = useData<PageData>()

  // Off-preview this renders `initialPage` and mounts nothing at all; under an
  // open session it renders the admin's unsaved edits. See
  // `lib/live-preview/document.tsx`.
  return (
    <LivePreviewDocument initialData={initialPage} slug="pages">
      {(page) => <PageTemplate page={page} />}
    </LivePreviewDocument>
  )
}
