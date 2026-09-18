import type { NotesBlock, NotesDocument, ReflectionSession, ScriptureQuote, ScriptureVerse } from '../types'

export function quoteText(quote: ScriptureQuote): string {
  const verses = quote.verses.map((verse) => `${verse.label ? `[${verse.label}] ` : ''}${verse.text}`)
  return `${verses.join('\n')}\n— ${quote.reference} (ESV)`
}

export function notesText(document: NotesDocument): string {
  return document.content.map((block) => {
    if (block.type === 'scriptureQuote') return quoteText(block.attrs)
    return (block.content ?? []).map((part) => part.type === 'text' ? part.text : '\n').join('')
  }).join('\n')
}

function paragraph(text: string): NotesBlock {
  return { type: 'paragraph', content: text ? [{ type: 'text', text }] : [] }
}

function legacyQuote(lines: string[], start: number) {
  const verses: ScriptureVerse[] = []
  let end = start
  while (lines[end]?.startsWith('> ')) {
    const match = /^> (?:\[(\d+[a-z]?)\] )?(.+)$/.exec(lines[end])
    if (!match) return undefined
    verses.push({ id: `legacy-${end}`, label: match[1] ?? '', text: match[2] })
    end++
  }
  const attribution = /^— (.+) \(ESV\)$/.exec(lines[end] ?? '')
  if (!verses.length || !attribution) return undefined
  return { block: { type: 'scriptureQuote', attrs: { reference: attribution[1], verses } } as NotesBlock, end }
}

export function documentFromText(text: string): NotesDocument {
  const lines = text.split('\n')
  const content: NotesBlock[] = []
  for (let index = 0; index < lines.length; index++) {
    const quote = legacyQuote(lines, index)
    if (quote) {
      content.push(quote.block)
      index = quote.end
    } else {
      content.push(paragraph(lines[index]))
    }
  }
  return { version: 1, type: 'doc', content }
}

function record(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

function validVerse(value: unknown): value is ScriptureVerse {
  return record(value) && typeof value.id === 'string' && typeof value.label === 'string'
    && typeof value.text === 'string' && value.text.length > 0
}

function parseBlock(value: unknown): NotesBlock {
  if (!record(value)) throw new Error('Invalid notes block.')
  if (value.type === 'scriptureQuote' && record(value.attrs)) {
    const { reference, verses } = value.attrs
    if (typeof reference !== 'string' || !reference.trim() || !Array.isArray(verses) || !verses.length || !verses.every(validVerse)) {
      throw new Error('Invalid Scripture quote in backup.')
    }
    return { type: 'scriptureQuote', attrs: { reference, verses: verses.map(({ id, label, text }) => ({ id, label, text })) } }
  }
  if (value.type !== 'paragraph' || (value.content !== undefined && !Array.isArray(value.content))) {
    throw new Error('Unsupported notes block.')
  }
  const content = (value.content ?? []) as unknown[]
  return { type: 'paragraph', content: content.map((part) => {
    if (!record(part)) throw new Error('Invalid notes text.')
    if (part.type === 'hardBreak') return { type: 'hardBreak' as const }
    if (part.type === 'text' && typeof part.text === 'string') return { type: 'text' as const, text: part.text }
    throw new Error('Unsupported notes text.')
  }) }
}

export function parseNotesDocument(value: unknown): NotesDocument {
  if (!record(value) || value.version !== 1 || value.type !== 'doc' || !Array.isArray(value.content) || !value.content.length) {
    throw new Error('Unsupported notes document.')
  }
  return { version: 1, type: 'doc', content: value.content.map(parseBlock) }
}

export function sessionDocument(session: Pick<ReflectionSession, 'notes' | 'notesDocument'>): NotesDocument {
  return session.notesDocument ? parseNotesDocument(session.notesDocument) : documentFromText(session.notes)
}

export function withNotesDocument(session: ReflectionSession): ReflectionSession {
  const notesDocument = sessionDocument(session)
  return { ...session, notesDocument, notes: notesText(notesDocument) }
}
