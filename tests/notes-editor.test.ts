import { describe, expect, it } from 'vitest'
import { insertTextAtSelection } from '../src/hooks/useNotesEditor'

describe('insertTextAtSelection', () => {
  it('inserts into an empty note without extra spacing', () => {
    expect(insertTextAtSelection('', 'A verse', { start: 0, end: 0 })).toEqual({
      text: 'A verse',
      caret: 7,
    })
  })

  it('separates a quote from surrounding prose', () => {
    expect(insertTextAtSelection('BeforeAfter', 'A verse', { start: 6, end: 6 })).toEqual({
      text: 'Before\n\nA verse\n\nAfter',
      caret: 17,
    })
  })

  it('replaces selected text', () => {
    expect(insertTextAtSelection('Before old after', 'A verse', { start: 7, end: 10 }).text).toBe(
      'Before \n\nA verse\n\n after',
    )
  })
})
