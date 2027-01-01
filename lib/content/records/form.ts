/** The Form fields the site reads, where a page embeds one. */

import type { Form } from '@/types/payload/payload-types'

/**
 * The fields `FormBuilder` renders and submits with. Not `FormFields`, which would read as the
 * form's own inputs.
 */
export type EmbeddedForm = Pick<
  Form,
  | 'id'
  | 'title'
  | 'fields'
  | 'submitButtonLabel'
  | 'confirmationType'
  | 'confirmationMessage'
  | 'redirect'
  | 'actionType'
>
