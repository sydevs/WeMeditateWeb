import { describe, it, expect } from 'vitest'
import { tocLinks } from './lexical-helpers'

const ids = (entries: Parameters<typeof tocLinks>[0]) => tocLinks(entries).map((link) => link.id)

describe('tocLinks', () => {
  it('takes the id of the heading an entry was stamped against', () => {
    expect(ids([{ text: 'Benefits', occurrence: 1 }])).toEqual(['benefits--2'])
    expect(
      ids([
        { text: 'Step', occurrence: 0 },
        { text: 'Step', occurrence: 1 },
        { text: 'Step 2', occurrence: 0 },
      ]),
    ).toEqual(['step', 'step--2', 'step-2'])
  })

  it('numbers an entry stored without an occurrence by order of appearance', () => {
    expect(ids([{ text: 'Benefits' }, { text: 'Practice' }, { text: 'Benefits' }])).toEqual([
      'benefits',
      'practice',
      'benefits--2',
    ])
  })

  it('never gives a stamped and an unstamped entry the same id', () => {
    expect(ids([{ text: 'Benefits', occurrence: 1 }, { text: 'Benefits' }])).toEqual([
      'benefits--2',
      'benefits',
    ])
    expect(ids([{ text: 'Benefits' }, { text: 'Benefits', occurrence: 0 }])).toEqual([
      'benefits--2',
      'benefits',
    ])
  })

  it('leaves out an entry whose text has no anchor, and keeps the text it links', () => {
    expect(tocLinks([{ text: '  ' }, { text: null }, { text: 'Why?' }])).toEqual([
      { id: 'why', text: 'Why?' },
    ])
  })

  it('treats an unusable occurrence as none', () => {
    expect(
      ids([
        { text: 'Step', occurrence: -1 },
        { text: 'Step', occurrence: 1.5 },
      ]),
    ).toEqual(['step', 'step--2'])
  })
})
