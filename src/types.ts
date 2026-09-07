export type SessionStatus = 'active' | 'prayer' | 'awaitingSave' | 'saved' | 'cancelled'

export interface BibleSelection {
  reference: string
  canonical: string
  verseCount: number
  cachedText?: string
  cachedAt?: number
}

export interface ReflectionSession {
  id: string
  startedAt: number
  endsAt: number
  prayerAt?: number
  durationSeconds: number
  status: SessionStatus
  notes: string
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
}

export interface ScriptureResult {
  query: string
  canonical: string
  text: string
  verseCount: number
}

export interface PassageCacheEntry extends ScriptureResult {
  key: string
  cachedAt: number
}

export interface BackupFile {
  format: 'daily-pause-backup'
  version: 1
  exportedAt: string
  settings: AppSettings
  sessions: ReflectionSession[]
}
