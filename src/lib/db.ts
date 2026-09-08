import { openDB, type DBSchema } from 'idb'
import type { AppSettings, PassageCacheEntry, ReflectionSession } from '../types'
import { verseRowsFromText } from './scripture'

const DB_NAME = 'daily-pause'
const DB_VERSION = 2
const PASSAGE_CACHE_LIMIT = 450

interface DailyPauseDB extends DBSchema {
  sessions: {
    key: string
    value: ReflectionSession
    indexes: { 'by-status': string; 'by-updated': number }
  }
  settings: { key: 'settings'; value: AppSettings }
  passages: { key: string; value: PassageCacheEntry; indexes: { 'by-cached': number } }
}

const database = openDB<DailyPauseDB>(DB_NAME, DB_VERSION, {
  upgrade(db, oldVersion) {
    if (oldVersion >= 1) return
    const sessions = db.createObjectStore('sessions', { keyPath: 'id' })
    sessions.createIndex('by-status', 'status')
    sessions.createIndex('by-updated', 'updatedAt')
    db.createObjectStore('settings', { keyPath: 'id' })
    const passages = db.createObjectStore('passages', { keyPath: 'key' })
    passages.createIndex('by-cached', 'cachedAt')
  },
})

function defaultSettings(): AppSettings {
  return {
    id: 'settings',
    lastDurationSeconds: 10 * 60,
    spotifyPlaylistUrl: '',
    notificationsEnabled: false,
    installationId: crypto.randomUUID(),
    appearance: 'system',
    defaultPrayerLeadSeconds: 2 * 60,
  }
}

export function normalizeSettings(settings: AppSettings): AppSettings {
  return { ...settings, defaultPrayerLeadSeconds: settings.defaultPrayerLeadSeconds ?? 2 * 60 }
}

export function normalizeSession(session: ReflectionSession): ReflectionSession {
  const legacy = session as ReflectionSession & { mode?: 'timed' | 'untimed'; title?: string }
  return {
    ...session,
    mode: legacy.mode ?? 'timed',
    title: legacy.title ?? '',
  }
}

export async function getSettings(): Promise<AppSettings> {
  const db = await database
  const stored = await db.get('settings', 'settings')
  if (stored) return normalizeSettings(stored)
  const settings = defaultSettings()
  await db.put('settings', settings)
  return settings
}

export async function putSettings(settings: AppSettings): Promise<void> {
  const db = await database
  await db.put('settings', settings)
}

export async function putSession(session: ReflectionSession): Promise<void> {
  const db = await database
  await db.put('sessions', { ...session, updatedAt: Date.now() })
}

export async function getSession(id: string): Promise<ReflectionSession | undefined> {
  const db = await database
  const session = await db.get('sessions', id)
  return session ? normalizeSession(session) : undefined
}

export async function getSessions(): Promise<ReflectionSession[]> {
  const db = await database
  return (await db.getAll('sessions')).map(normalizeSession).sort((a, b) => b.updatedAt - a.updatedAt)
}

export async function getUnfinishedSession(): Promise<ReflectionSession | undefined> {
  const sessions = await getSessions()
  return sessions.find((session) => ['draft', 'active', 'prayer', 'paused', 'awaitingSave'].includes(session.status))
}

export async function deleteSession(id: string): Promise<void> {
  const db = await database
  await db.delete('sessions', id)
}

export async function replaceAllData(settings: AppSettings, sessions: ReflectionSession[]): Promise<void> {
  const db = await database
  const tx = db.transaction(['settings', 'sessions'], 'readwrite')
  await tx.objectStore('sessions').clear()
  await tx.objectStore('settings').put(normalizeSettings(settings))
  for (const session of sessions) await tx.objectStore('sessions').put(normalizeSession(session))
  await tx.done
}

export function passageKey(reference: string): string {
  return reference.trim().toLowerCase().replace(/\s+/g, ' ')
}

export async function getCachedPassage(reference: string): Promise<PassageCacheEntry | undefined> {
  const db = await database
  const passage = await db.get('passages', passageKey(reference))
  return passage ? { ...passage, verses: passage.verses ?? verseRowsFromText(passage.text) } : undefined
}

export async function cachePassage(entry: Omit<PassageCacheEntry, 'key' | 'cachedAt'>): Promise<void> {
  const db = await database
  const tx = db.transaction('passages', 'readwrite')
  await tx.store.put({ ...entry, key: passageKey(entry.canonical), cachedAt: Date.now() })
  const entries = (await tx.store.getAll()).sort((a, b) => a.cachedAt - b.cachedAt)
  let total = entries.reduce((sum, item) => sum + item.verseCount, 0)
  for (const item of entries) {
    if (total <= PASSAGE_CACHE_LIMIT) break
    await tx.store.delete(item.key)
    total -= item.verseCount
  }
  await tx.done
}
