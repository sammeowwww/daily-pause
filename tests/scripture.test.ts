import { describe, expect, it } from 'vitest'
import { applyBookSuggestion, applyChapterSelection, bookSuggestions, findBibleBook } from '../src/lib/bibleBooks'
import { formatVerseQuote, verseRowsFromText } from '../src/lib/scripture'

describe('Bible book suggestions', () => {
  it('finds long and numbered book names using aliases', () => {
    expect(bookSuggestions('song')).toContain('Song of Solomon')
    expect(bookSuggestions('1 cor')).toContain('1 Corinthians')
  })

  it('preserves a typed chapter when completing a book', () => {
    expect(applyBookSuggestion('Song 3:1', 'Song of Solomon')).toBe('Song of Solomon 3:1')
  })

  it('provides the complete chapter range for short and long books', () => {
    expect(findBibleBook('Psalm')?.chapters).toBe(150)
    expect(findBibleBook('Isaiah')?.chapters).toBe(66)
    expect(findBibleBook('Philemon')?.chapters).toBe(1)
    expect(findBibleBook('Rev')?.chapters).toBe(22)
  })

  it('formats a selected chapter as a searchable reference', () => {
    expect(applyChapterSelection(findBibleBook('Psalms')!, 23)).toBe('Psalms 23')
  })
})

describe('selectable Scripture verses', () => {
  it('splits verse-numbered ESV text and formats selected quotes', () => {
    const verses = verseRowsFromText('[16] For God so loved the world. [17] For God did not send his Son to condemn the world.')
    expect(verses).toHaveLength(2)
    expect(formatVerseQuote([verses[1]], 'John 3:16–17')).toBe('> [17] For God did not send his Son to condemn the world.\n— John 3:16–17 (ESV)')
  })
})
