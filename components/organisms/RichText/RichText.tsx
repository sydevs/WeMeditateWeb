import { type ComponentProps, type ReactNode } from 'react'
import {
  RichText as LexicalRichText,
  defaultJSXConverters,
} from '@payloadcms/richtext-lexical/react'
import type { JSXConverters } from '@payloadcms/richtext-lexical/react'
import { Image, Link } from '@/components/atoms'
import { populatedImage, type ImageFields } from '@/lib/content/records/image'
import { FormBuilder } from '@/components/organisms/FormBuilder'
import { documentHref, type RelationValue } from '@/lib/urls/document-routes'
import { isPopulated, type Relation } from '@/lib/content/payload-relationships'
import type { EmbeddedForm } from '@/lib/content/records/form'
import { headingAnchorId, relationshipLabel } from './lexical-helpers'
import { blockConverters } from './blockConverters'

/** The serialized-editor-state shape the underlying converter expects. */
type LexicalEditorState = ComponentProps<typeof LexicalRichText>['data']

/**
 * Render an upload image caption. A SahajCloud caption may be a plain string
 * or a nested Lexical document. Anything else renders nothing.
 */
function renderCaption(caption: unknown): ReactNode {
  if (!caption) {
    return null
  }
  if (typeof caption === 'string') {
    return caption
  }
  if (isPopulated<Record<string, unknown>>(caption) && 'root' in caption) {
    // Captions rarely contain links/blocks, so the library defaults are enough.
    return <LexicalRichText disableContainer data={caption as unknown as LexicalEditorState} />
  }

  return null
}

/**
 * A link to a URL the editor supplied, or its words alone when the field is
 * empty — never an anchor pointing nowhere.
 */
function urlLink(url: string | null | undefined, newTab: unknown, children: ReactNode): ReactNode {
  return url ? (
    <Link external={Boolean(newTab)} href={url}>
      {children}
    </Link>
  ) : (
    <>{children}</>
  )
}

/**
 * Converter overrides layered on the library defaults, for the nodes needing app-specific
 * behaviour — anchored headings, locale-aware links, embedded forms, Cloudflare-optimized images
 * — with every node it has no converter for rendering nothing. It draws no design: the current
 * one was removed ahead of a redesign (#404), so a node renders as the plain element naming it.
 */
const CONVERTERS: JSXConverters = {
  ...defaultJSXConverters,

  // Custom Page blocks, keyed by `blockType`. A block with no entry in
  // `blockConverters` falls through to the `unknown` converter and renders nothing.
  blocks: blockConverters,

  // Headings get a slugified anchor id so a table of contents can link to
  // them. An `h1` in the content is downgraded to `h2`: the page's title is
  // the one `<h1>`.
  heading: ({ node, nodesToJSX, parent, childIndex }) => {
    const Tag =
      typeof node.tag === 'string' && /^h[2-6]$/.test(node.tag)
        ? (node.tag as 'h2' | 'h3' | 'h4' | 'h5' | 'h6')
        : 'h2'
    const id = headingAnchorId(node, parent, childIndex)

    return <Tag id={id || undefined}>{nodesToJSX({ nodes: node.children })}</Tag>
  },

  // Render links through the locale-aware Link atom. An internal link
  // resolves through the single source-of-truth route mapper. An
  // unresolvable reference degrades to plain text, not a dead /undefined link.
  link: ({ node, nodesToJSX }) => {
    const children = nodesToJSX({ nodes: node.children })
    const fields = node.fields

    if (fields?.linkType === 'internal' && fields.doc) {
      const href = documentHref(fields.doc.relationTo ?? '', fields.doc.value as RelationValue)

      return href ? <Link href={href}>{children}</Link> : <>{children}</>
    }

    return urlLink(fields?.url, fields?.newTab, children)
  },

  // An autolink is a URL the editor detected in the text. It carries no
  // internal reference, so it is the external branch above and nothing else.
  autolink: ({ node, nodesToJSX }) =>
    urlLink(node.fields?.url, node.fields?.newTab, nodesToJSX({ nodes: node.children })),

  // A relationship node links to the referenced document through the mapper,
  // with one exception: a `forms` reference is the form itself, embedded by
  // the editor to be filled in, so it renders rather than linking. Every
  // other collection with no public route degrades to its plain label.
  relationship: ({ node }) => {
    if (node.relationTo === 'forms') {
      return isPopulated<EmbeddedForm>(node.value) ? <FormBuilder form={node.value} /> : null
    }
    const label = relationshipLabel(node.value)

    if (!label) {
      return null
    }
    const href = documentHref(node.relationTo ?? '', node.value as RelationValue)

    return href ? <Link href={href}>{label}</Link> : <>{label}</>
  },

  // Inside a <figure>, with the image's credit and the editor's caption beneath it. The image
  // keeps its own ratio: its width and height reserve the box where SahajCloud knows them. The
  // editor's alignment field is not read, because alignment is design.
  upload: ({ node }) => {
    const image = populatedImage(node.value as Relation<ImageFields>)

    if (!image) {
      return null
    }
    const fields = node.fields as { caption?: unknown; alt?: string | null } | undefined
    const caption = renderCaption(fields?.caption)
    const credit = image.credit

    return (
      <figure>
        <Image
          alt={fields?.alt ?? image.alt}
          aspectRatio={image.aspectRatio}
          height={image.height}
          // Nothing constrains the column while the site carries no design
          // (#404), so a body image can be as wide as the window.
          sizes="100vw"
          src={image.url}
          uncropped={Boolean(image.width && image.height)}
          width={image.width}
        />
        {caption || credit ? (
          <figcaption>
            {credit ? <small>{credit}</small> : null}
            {caption}
          </figcaption>
        ) : null}
      </figure>
    )
  },

  // Every node with no converter renders nothing: a custom Page block the
  // redesign has not drawn yet, or one SahajCloud adds later. A page must
  // never break on content it cannot show.
  unknown: () => null,
}

export interface RichTextProps {
  /** PayloadCMS Lexical serialized editor state, for example `page.content`. */
  content?: { root?: unknown }
  /**
   * Classes for a wrapping `<div>`. The forms pass their own text size here.
   * Without it the content renders with no wrapper at all.
   */
  className?: string
}

/**
 * Renders PayloadCMS Lexical rich-text content as unstyled semantic HTML. Use it for any
 * SahajCloud rich-text field, a page body or a form's confirmation. A node or block with no
 * converter renders nothing, so a page never breaks on content it cannot show.
 *
 * Wraps `@payloadcms/richtext-lexical/react`'s converter, imported only
 * through the `/react` subpath, which is render-only and Workers-safe, with
 * app-specific overrides for headings, links, relationships, and uploads.
 */
export function RichText({ content, className }: RichTextProps) {
  if (!content || !content.root) {
    return null
  }

  const rendered = (
    <LexicalRichText
      disableContainer
      converters={CONVERTERS}
      data={content as unknown as LexicalEditorState}
    />
  )

  return className ? <div className={className}>{rendered}</div> : rendered
}
