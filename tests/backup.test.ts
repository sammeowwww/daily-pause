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
  defaultPrayerLeadSeconds: 120,
}

describe('journal backup', () => {
  it('creates and reads a versioned backup', () => {
    const backup = createBackup(settings, [makeSession(60, 1_000)])
    expect(parseBackup(backup).sessions).toHaveLength(1)
    expect(backup.format).toBe('daily-pause-backup')
    expect(backup.version).toBe(3)
  })

  it('upgrades a version one backup without losing reflections', () => {
    const legacy = { ...createBackup(settings, [makeSession(60, 1_000)]), version: 1 }
    delete (legacy.settings as Partial<AppSettings>).defaultPrayerLeadSeconds
    delete (legacy.sessions[0] as Partial<(typeof legacy.sessions)[number]>).mode
    delete (legacy.sessions[0] as Partial<(typeof legacy.sessions)[number]>).title
    const restored = parseBackup(legacy)
    expect(restored.version).toBe(3)
    expect(restored.settings.defaultPrayerLeadSeconds).toBe(120)
    expect(restored.sessions[0]).toMatchObject({ mode: 'timed', title: '' })
  })

  it('rejects unknown files', () => {
    expect(() => parseBackup({ hello: 'world' })).toThrow('backup format is not supported')
  })
})
