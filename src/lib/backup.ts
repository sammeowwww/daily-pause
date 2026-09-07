import type { AppSettings, BackupFile, ReflectionSession } from '../types'

export function createBackup(settings: AppSettings, sessions: ReflectionSession[]): BackupFile {
  return {
    format: 'daily-pause-backup',
    version: 1,
    exportedAt: new Date().toISOString(),
    settings,
    sessions,
  }
}

export function parseBackup(value: unknown): BackupFile {
  if (!value || typeof value !== 'object') throw new Error('This is not a Daily Pause backup.')
  const backup = value as Partial<BackupFile>
  if (backup.format !== 'daily-pause-backup' || backup.version !== 1 || !backup.settings || !Array.isArray(backup.sessions)) {
    throw new Error('This backup format is not supported.')
  }
  return backup as BackupFile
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
