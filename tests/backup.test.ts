import { describe, expect, it } from 'vitest'
import { createBackup, parseBackup } from '../src/lib/backup'
import { makeSession } from '../src/lib/time'
import type { AppSettings } from '../src/types'

const settings: AppSettings = {
  id: 'settings',
  lastDurationSeconds: 600,
  spotifyPlaylistUrl: '',
  notificationsEnabled: false,
  installationId: 'test-device',
  appearance: 'system',
}

describe('journal backup', () => {
  it('creates and reads a versioned backup', () => {
    const backup = createBackup(settings, [makeSession(60, 1_000)])
    expect(parseBackup(backup).sessions).toHaveLength(1)
    expect(backup.format).toBe('daily-pause-backup')
  })

  it('rejects unknown files', () => {
    expect(() => parseBackup({ hello: 'world' })).toThrow('backup format is not supported')
  })
})
