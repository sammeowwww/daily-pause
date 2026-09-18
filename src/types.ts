export type SessionStatus = 'draft' | 'active' | 'prayer' | 'paused' | 'awaitingSave' | 'saved' | 'cancelled'
export type ReflectionMode = 'timed' | 'untimed'

export interface BibleSelection {
  reference: string
  canonical: string
  verseCount: number
  cachedText?: string
  cachedAt?: number
}

export interface ReflectionSession {
  id: string
  mode: ReflectionMode
  title: string
  startedAt: number
  endsAt?: number
  prayerAt?: number
  prayerLeadSeconds?: number | null
  pausedAt?: number
  statusBeforePause?: 'active' | 'prayer'
  durationSeconds: number
  status: SessionStatus
  notes: string
  notesDocument?: NotesDocument
  bible?: BibleSelection
  createdAt: number
  updatedAt: number
  savedAt?: number
}

export interface AppSettings {
  id: 'settings'
  lastDurationSeconds: number
  spotifyPlaylistUrl: string
  notificationsEnabled: boolean
  installationId: string
  appearance: 'system' | 'light' | 'dark'
  defaultPrayerLeadSeconds: number | null
}

export interface ScriptureVerse {
  id: string
  label: string
  text: string
}

export interface ScriptureResult {
  query: string
  canonical: string
  text: string
  verseCount: number
  verses?: ScriptureVerse[]
}

export interface PassageCacheEntry extends ScriptureResult {
  key: string
  cachedAt: number
}

export interface BackupFile {
  format: 'daily-pause-backup'
  version: 3
  exportedAt: string
  settings: AppSettings
  sessions: ReflectionSession[]
}

export interface ScriptureQuote {
  reference: string
  verses: ScriptureVerse[]
}

export type NotesBlock =
  | { type: 'paragraph'; content?: Array<{ type: 'text'; text: string } | { type: 'hardBreak' }> }
  | { type: 'scriptureQuote'; attrs: ScriptureQuote }

export interface NotesDocument {
  version: 1
  type: 'doc'
  content: NotesBlock[]
}
