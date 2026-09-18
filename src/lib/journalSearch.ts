import type { ReflectionSession } from '../types'
import { notesText } from './notes'

function searchableText(session: ReflectionSession): string {
  const notes = session.notesDocument ? notesText(session.notesDocument) : session.notes
  return [session.title, notes, session.bible?.reference, session.bible?.canonical].filter(Boolean).join(' ').toLowerCase()
}

export function searchReflections(sessions: ReflectionSession[], query: string): ReflectionSession[] {
  const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean)
  return sessions.filter((session) => {
    if (session.status !== 'saved') return false
    const text = searchableText(session)
    return terms.every((term) => text.includes(term))
  })
}
