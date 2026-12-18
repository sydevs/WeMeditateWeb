import { describe, it, expect } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { openTag } from '@/tests/_helpers/markup'
import { RichText } from './RichText'

/** Wrap top-level nodes in a serialized Lexical editor state. */
function editorState(children: unknown[]) {
  return {
    root: {
      type: 'root',
      children,
      direction: 'ltr' as const,
      format: '' as const,
      indent: 0,
      version: 1,
    },
  }
}

const text = (value: string, format = 0) => ({
  type: 'text',
  text: value,
  format,
  detail: 0,
  mode: 'normal',
  style: '',
  version: 1,
})

const paragraph = (children: unknown[]) => ({
  type: 'paragraph',
  children,
  direction: 'ltr',
  format: '',
  indent: 0,
  version: 1,
})

/** A serialized `<h2>` heading with one text leaf. */
const heading = (value: string) => ({
  type: 'heading',
  tag: 'h2',
  children: [text(value)],
  version: 1,
})

/** A serialized custom-block node (`fields.blockType` + the block's fields). */
const block = (blockType: string, fields: Record<string, unknown>) => ({
  type: 'block',
  fields: { blockType, id: blockType, ...fields },
  format: '',
  version: 2,
})

/** A populated Cloudflare image ref. */
const img = (over: Record<string, unknown> = {}) => ({
  id: 1,
  url: 'https://imagedelivery.net/acct/img/',
  alt: 'Image alt',
  width: 1200,
  height: 800,
  ...over,
})

describe('<RichText>', () => {
  it('renders nothing for empty/missing content', () => {
    expect(renderToStaticMarkup(<RichText content={null} />)).toBe('')
    expect(renderToStaticMarkup(<RichText content={undefined} />)).toBe('')
    expect(renderToStaticMarkup(<RichText content={{}} />)).toBe('')
  })

  it('renders paragraphs with formatted (bold) text via the default converters', () => {
    const html = renderToStaticMarkup(
      <RichText content={editorState([paragraph([text('Hello '), text('world', 1)])])} />,
    )

    expect(html).toContain('<p')
    expect(html).toContain('Hello ')
    expect(html).toContain('<strong')
    expect(html).toContain('world')
  })

  it('gives headings a slugified anchor id and uses the node tag', () => {
    const html = renderToStaticMarkup(
      <RichText
        content={editorState([
          { type: 'heading', tag: 'h2', children: [text('Hello World!')], version: 1 },
          { type: 'heading', tag: 'h3', children: [text('Café Société')], version: 1 },
        ])}
      />,
    )

    expect(html).toContain('<h2 id="hello-world"')
    // Native letters stay: a diacritic is not folded away.
    expect(html).toContain('<h3 id="café-société"')
  })

  it('numbers headings that slugify alike, counting only top-level headings', () => {
    const html = renderToStaticMarkup(
      <RichText
        content={editorState([
          heading('Benefits'),
          paragraph([text('Body')]),
          heading('Practice'),
          block('splash', { title: 'Undrawn' }),
          heading('   '),
          heading('Benefits'),
          heading('Benefits!'),
        ])}
      />,
    )

    // `--2`, `--3` is SahajCloud's stored `occurrence` plus one, so a stored
    // table-of-contents entry resolves to the heading it was stamped against.
    expect(html).toBe(
      '<h2 id="benefits">Benefits</h2><p>Body</p><h2 id="practice">Practice</h2>' +
        '<h2>   </h2><h2 id="benefits--2">Benefits</h2><h2 id="benefits--3">Benefits!</h2>',
    )
  })

  it('keeps a heading whose own words slugify to a suffixed id apart from the suffixed one', () => {
    const html = renderToStaticMarkup(
      <RichText content={editorState([heading('Step'), heading('Step 2'), heading('Step')])} />,
    )

    expect(html).toBe(
      '<h2 id="step">Step</h2><h2 id="step-2">Step 2</h2><h2 id="step--2">Step</h2>',
    )
  })

  it('numbers only top-level headings, as SahajCloud stamps them', () => {
    const quote = {
      type: 'quote',
      children: [heading('Benefits'), heading('Benefits')],
      version: 1,
    }
    const html = renderToStaticMarkup(
      <RichText content={editorState([heading('Benefits'), quote, heading('Benefits')])} />,
    )

    // A nested heading takes no suffix and does not advance the count, so the last
    // top-level heading is still the second one a stored entry means.
    expect(html).toBe(
      '<h2 id="benefits">Benefits</h2>' +
        '<blockquote><h2 id="benefits">Benefits</h2><h2 id="benefits">Benefits</h2></blockquote>' +
        '<h2 id="benefits--2">Benefits</h2>',
    )
  })

  it('reads a line break in a heading as a newline, as the stored entry text does', () => {
    const lineBreak = { type: 'linebreak', version: 1 }
    const html = renderToStaticMarkup(
      <RichText
        content={editorState([
          { type: 'heading', tag: 'h2', children: [text('Step one'), lineBreak, text('Part A')] },
        ])}
      />,
    )

    expect(html).toContain('<h2 id="step-one-part-a"')
  })

  it('downgrades an h1 heading to h2 to avoid colliding with the page title', () => {
    const html = renderToStaticMarkup(
      <RichText
        content={editorState([
          { type: 'heading', tag: 'h1', children: [text('Title')], version: 1 },
        ])}
      />,
    )

    expect(html).toContain('<h2')
    expect(html).not.toContain('<h1')
  })

  it('renders an internal page link through the route mapper', () => {
    const html = renderToStaticMarkup(
      <RichText
        content={editorState([
          paragraph([
            {
              type: 'link',
              fields: {
                linkType: 'internal',
                newTab: false,
                doc: { relationTo: 'pages', value: { id: 1, slug: 'about', path: 'about' } },
              },
              children: [text('About us')],
              version: 1,
            },
          ]),
        ])}
      />,
    )

    expect(html).toContain('href="/about"')
    expect(html).toContain('About us')
  })

  it('renders a custom external link with new-tab attributes', () => {
    const html = renderToStaticMarkup(
      <RichText
        content={editorState([
          paragraph([
            {
              type: 'link',
              fields: { linkType: 'custom', url: 'https://example.com', newTab: true },
              children: [text('External')],
              version: 1,
            },
          ]),
        ])}
      />,
    )

    expect(html).toContain('href="https://example.com"')
    expect(html).toContain('target="_blank"')
    expect(html).toContain('rel="noopener noreferrer"')
  })

  it('degrades an internal link to an unroutable collection to plain text (no dead link)', () => {
    const html = renderToStaticMarkup(
      <RichText
        content={editorState([
          paragraph([
            {
              type: 'link',
              fields: {
                linkType: 'internal',
                newTab: false,
                doc: { relationTo: 'forms', value: { id: 9 } },
              },
              children: [text('Contact form')],
              version: 1,
            },
          ]),
        ])}
      />,
    )

    expect(html).toContain('Contact form')
    expect(html).not.toContain('<a')
  })

  it('renders an inline relationship as a link to the mapped route', () => {
    const html = renderToStaticMarkup(
      <RichText
        content={editorState([
          {
            type: 'relationship',
            relationTo: 'pages',
            value: { id: 2, slug: 'guide', path: 'learn/guide', title: 'The Guide' },
            version: 1,
          },
        ])}
      />,
    )

    expect(html).toContain('href="/learn/guide"')
    expect(html).toContain('The Guide')
  })

  it('degrades an inline relationship to an unroutable collection to plain text', () => {
    const html = renderToStaticMarkup(
      <RichText
        content={editorState([
          {
            type: 'relationship',
            relationTo: 'app-cards',
            value: { id: 3, title: 'An App Card' },
            version: 1,
          },
        ])}
      />,
    )

    expect(html).toContain('An App Card')
    expect(html).not.toContain('<a')
  })

  it('renders an embedded form, rather than linking to it', () => {
    // A `forms` reference is the one relationship that is content: the editor
    // embedded it to be filled in, and it has no page of its own to link to.
    // The fields are asserted in FormBuilder.test.tsx.
    const html = renderToStaticMarkup(
      <RichText
        content={editorState([
          {
            type: 'relationship',
            relationTo: 'forms',
            value: {
              id: 9,
              title: 'Write to us',
              actionType: 'contact',
              submitButtonLabel: 'Send message',
              fields: [{ blockType: 'email', name: 'email', label: 'Your email', required: true }],
            },
            version: 1,
          },
        ])}
      />,
    )

    expect(html).toContain('Write to us')
    expect(html).not.toContain('<a')
    // The fields server-render, so a crawler and a reader without JS both get
    // them. Losing this means the component went back behind ClientOnly.
    expect(html).toContain('<form')
    expect(html).toContain('name="email"')
  })

  it('renders nothing for an embedded form that came back as a bare id', () => {
    const html = renderToStaticMarkup(
      <RichText
        content={editorState([{ type: 'relationship', relationTo: 'forms', value: 9, version: 1 }])}
      />,
    )

    expect(html).not.toContain('<form')
  })

  it('skips an upload whose value is an unpopulated bare id', () => {
    const html = renderToStaticMarkup(
      <RichText
        content={editorState([
          { type: 'upload', relationTo: 'images', value: 4, fields: {}, version: 1 },
        ])}
      />,
    )

    expect(html).not.toContain('<figure')
    expect(html).not.toContain('<img')
  })

  /** One `images` upload node, centered unless `fields` says otherwise. */
  const upload = (value: Record<string, unknown>, fields: Record<string, unknown> = {}) =>
    renderToStaticMarkup(
      <RichText
        content={editorState([
          {
            type: 'upload',
            relationTo: 'images',
            value: img(value),
            fields: { align: 'center', ...fields },
            version: 1,
          },
        ])}
      />,
    )

  it('prints an uploaded image’s credit in its figcaption, above the caption', () => {
    const html = upload({ credit: 'Yoshitoshi, 1887' }, { caption: 'Bodhidharma in meditation' })
    const figcaption = html.slice(html.indexOf('<figcaption'), html.indexOf('</figcaption>'))

    expect(figcaption).toContain('<small')
    expect(figcaption).toContain('Yoshitoshi, 1887')
    expect(figcaption.indexOf('Yoshitoshi, 1887')).toBeLessThan(
      figcaption.indexOf('Bodhidharma in meditation'),
    )
  })

  it('gives a credit with no caption a figcaption of its own, and a blank credit none', () => {
    // SahajCloud stores an unset credit as "", and a typed one can end in a space.
    const credited = upload({ credit: 'Prasad Beaven ' }, { align: 'left' })
    const blank = upload({ credit: '' })

    expect(credited).toContain('<figcaption')
    expect(credited).toContain('>Prasad Beaven</small>')
    expect(blank).toContain('<figure')
    expect(blank).not.toContain('<figcaption')
  })

  it('renders a content-index block from server-resolved items', () => {
    const html = renderToStaticMarkup(
      <RichText
        content={editorState([
          block('content-index', {
            type: 'pages',
            limit: 10,
            resolvedItems: [
              {
                id: 2,
                title: 'About Sahaja',
                href: '/about',
                thumbnailSrc: 'https://imagedelivery.net/a/b/',
                aspectRatio: 'video',
              },
            ],
          }),
        ])}
      />,
    )

    expect(html).toContain('About Sahaja')
    expect(html).toContain('href="/about"')
  })

  it('renders nothing for a content-index block with no resolved items', () => {
    const html = renderToStaticMarkup(
      <RichText
        content={editorState([
          block('content-index', { type: 'lectures', limit: 100, resolvedItems: [] }),
        ])}
      />,
    )

    expect(html).not.toContain('href=')
  })

  it('renders an upload image in a <figure> with a Cloudflare variant and its caption', () => {
    const html = renderToStaticMarkup(
      <RichText
        content={editorState([
          {
            type: 'upload',
            relationTo: 'images',
            value: {
              id: 4,
              url: 'https://imagedelivery.net/acct/img123/',
              alt: 'A sunrise',
              width: 1600,
              height: 900,
            },
            fields: { align: 'center', caption: 'Sunrise over the hills' },
            version: 1,
          },
        ])}
      />,
    )

    expect(html).toContain('<figure>')
    expect(html).toContain('imagedelivery.net/acct/img123/width=640 640w')
    expect(html).toContain('alt="A sunrise"')
    expect(html).toContain('<figcaption>')
    expect(html).toContain('Sunrise over the hills')
  })

  it('draws an upload with known dimensions whole, at its own ratio', () => {
    // The 800×1652 scroll on /history-of-meditation: snapped to `square`, it
    // lost half its height.
    const tag = openTag(upload({ width: 800, height: 1652 }), 'img')

    expect(tag).toContain('width="800"')
    expect(tag).toContain('height="1652"')
  })

  it('opens no lightbox on an upload: the image is not a button', () => {
    expect(upload({})).not.toContain('<button')
  })

  it('anchors a non-Latin heading', () => {
    const html = renderToStaticMarkup(
      <RichText
        content={editorState([
          { type: 'heading', tag: 'h2', children: [text('Τα οφέλη του διαλογισμού')], version: 1 },
        ])}
      />,
    )

    expect(html).toContain('<h2 id="τα-οφέλη-του-διαλογισμού"')
  })

  it('renders a lexical blockquote as a plain <blockquote>', () => {
    const html = renderToStaticMarkup(
      <RichText
        content={editorState([{ type: 'quote', children: [text('A wise saying')], version: 1 }])}
      />,
    )

    expect(html).toContain('<blockquote')
    expect(html).toContain('A wise saying')
  })

  it.each(['textbox', 'quote', 'button', 'image-gallery', 'layout', 'splash', 'mystery-block'])(
    'renders nothing for a %s block, and still renders what follows it',
    (blockType) => {
      const html = renderToStaticMarkup(
        <RichText
          content={editorState([
            block(blockType, { title: 'Block title', text: 'Block text' }),
            { type: 'heading', tag: 'h2', children: [text('After the block')], version: 1 },
          ])}
        />,
      )

      expect(html).toBe('<h2 id="after-the-block">After the block</h2>')
    },
  )

  it('wraps the content only when a caller passes classes', () => {
    const content = editorState([paragraph([text('Hello')])])

    expect(renderToStaticMarkup(<RichText content={content} />)).toBe('<p>Hello</p>')
    expect(renderToStaticMarkup(<RichText className="text-sm" content={content} />)).toBe(
      '<div class="text-sm"><p>Hello</p></div>',
    )
  })
})
