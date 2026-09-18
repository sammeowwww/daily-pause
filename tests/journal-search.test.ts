import { describe, expect, it } from 'vitest'
import { searchReflections } from '../src/lib/journalSearch'
import { makeUntimedSession } from '../src/lib/time'
import { documentFromText } from '../src/lib/notes'
import type { ReflectionSession } from '../src/types'

const entries: ReflectionSession[] = [
  { ...makeUntimedSession(1000), id: 'first', status: 'saved', title: 'Gratitude', notes: 'Learning to trust', bible: { reference: 'Psalm 23', canonical: 'Psalm 23', verseCount: 6 } },
  { ...makeUntimedSession(2000), id: 'second', status: 'saved', title: 'Hope', notes: '', notesDocument: documentFromText('> [16] Love and hope.\n— John 3:16 (ESV)') },
  { ...makeUntimedSession(3000), id: 'draft', title: 'Gratitude', notes: 'Learning to trust' },
]

describe('private journal search', () => {
  it('matches terms across title, notes and Scripture, ignoring case and whitespace', () => {
    expect(searchReflections(entries, '  GRATITUDE  trust 23 ').map((entry) => entry.id)).toEqual(['first'])
  })
  it('searches quote content and attribution', () => {
    expect(searchReflections(entries, 'love john').map((entry) => entry.id)).toEqual(['second'])
  })
  it('requires all terms, excludes drafts and preserves order on clearing', () => {
    expect(searchReflections(entries, 'gratitude john')).toEqual([])
    expect(searchReflections(entries, '  ').map((entry) => entry.id)).toEqual(['first', 'second'])
  })
})
