import { describe, expect, it } from 'vitest'
import { documentFromText, notesText, parseNotesDocument } from '../src/lib/notes'
import { createBackup, parseBackup } from '../src/lib/backup'
import { makeUntimedSession } from '../src/lib/time'
import type { AppSettings } from '../src/types'

describe('structured notes compatibility', () => {
  it('preserves ordinary text, empty lines and ambiguous Markdown', () => {
    const original = 'Thoughts\n\n> My own quote\nEnd'
    expect(notesText(documentFromText(original))).toBe(original)
  })

  it('recognizes existing ESV bundles without losing surrounding writing', () => {
    const document = documentFromText('Before\n> [16] First.\n> [18] Third.\n— John 3:16–18 (ESV)\nAfter')
    expect(document.content.map((block) => block.type)).toEqual(['paragraph', 'scriptureQuote', 'paragraph'])
    expect(notesText(document)).toBe('Before\n[16] First.\n[18] Third.\n— John 3:16–18 (ESV)\nAfter')
  })

  it('rejects unknown document versions, nodes and malformed quotes', () => {
    expect(() => parseNotesDocument({ version: 2, type: 'doc', content: [] })).toThrow()
    expect(() => parseNotesDocument({ version: 1, type: 'doc', content: [{ type: 'script' }] })).toThrow()
    expect(() => parseNotesDocument({ version: 1, type: 'doc', content: [{ type: 'scriptureQuote', attrs: { reference: 'John 3', verses: [] } }] })).toThrow()
  })

  it('round trips documents and imports older plain-text backups', () => {
    const session = { ...makeUntimedSession(1000), notes: '> [1] A verse.\n— Psalm 1 (ESV)' }
    const settings = { id: 'settings' } as AppSettings
    const backup = createBackup(settings, [session])
    const restored = parseBackup(JSON.parse(JSON.stringify(backup)))
    expect(restored.sessions[0].notesDocument).toEqual(backup.sessions[0].notesDocument)
    expect(parseBackup({ ...backup, version: 2, sessions: [session] }).sessions[0].notesDocument?.content[0].type).toBe('scriptureQuote')
    expect(() => parseBackup({ ...backup, sessions: [{ ...session, notesDocument: { version: 999 } }] })).toThrow()
  })
})
