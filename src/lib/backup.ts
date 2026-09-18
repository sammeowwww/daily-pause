import { normalizeSession, normalizeSettings } from './db'
import type { AppSettings, BackupFile, ReflectionSession } from '../types'
import { withNotesDocument } from './notes'

export function createBackup(settings: AppSettings, sessions: ReflectionSession[]): BackupFile {
  return {
    format: 'daily-pause-backup',
    version: 3,
    exportedAt: new Date().toISOString(),
    settings,
    sessions: sessions.map(withNotesDocument),
  }
}

export function parseBackup(value: unknown): BackupFile {
  if (!value || typeof value !== 'object') throw new Error('This is not a Daily Pause backup.')
  const backup = value as Partial<BackupFile>
  if (backup.format !== 'daily-pause-backup' || ![1, 2, 3].includes(Number(backup.version)) || !backup.settings || !Array.isArray(backup.sessions)) {
    throw new Error('This backup format is not supported.')
  }
  return {
    format: 'daily-pause-backup',
    version: 3,
    exportedAt: backup.exportedAt ?? new Date().toISOString(),
    settings: normalizeSettings(backup.settings),
    sessions: backup.sessions.map((session) => {
      if (!session || typeof session.notes !== 'string' || typeof session.id !== 'string') throw new Error('Invalid reflection in backup.')
      return withNotesDocument(normalizeSession(session))
    }),
  }
}

export function downloadBackup(backup: BackupFile): void {
  const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = `daily-pause-${backup.exportedAt.slice(0, 10)}.json`
  anchor.click()
  URL.revokeObjectURL(url)
}
