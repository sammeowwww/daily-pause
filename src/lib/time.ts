import type { ReflectionSession, SessionStatus } from '../types'

export const MAX_DURATION_SECONDS = 30 * 60
export const PRAYER_SECONDS = 2 * 60

export function clampDuration(seconds: number): number {
  return Math.min(MAX_DURATION_SECONDS, Math.max(1, Math.round(seconds)))
}

export function formatDuration(totalSeconds: number): string {
  const safe = Math.max(0, Math.ceil(totalSeconds))
  const minutes = Math.floor(safe / 60)
  const seconds = safe % 60
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
}

export function durationFromAngle(angleRadians: number): number {
  const fullTurn = Math.PI * 2
  const normalized = ((angleRadians % fullTurn) + fullTurn) % fullTurn
  return clampDuration(Math.round((normalized / fullTurn) * MAX_DURATION_SECONDS))
}

export function angleFromDuration(seconds: number): number {
  return (clampDuration(seconds) / MAX_DURATION_SECONDS) * Math.PI * 2
}

export function statusAt(session: ReflectionSession, now = Date.now()): SessionStatus {
  if (session.status === 'saved' || session.status === 'cancelled' || session.status === 'awaitingSave') {
    return session.status
  }
  if (now >= session.endsAt) return 'awaitingSave'
  if (session.prayerAt && now >= session.prayerAt) return 'prayer'
  return 'active'
}

export function remainingSeconds(session: ReflectionSession, now = Date.now()): number {
  return Math.max(0, Math.ceil((session.endsAt - now) / 1000))
}

export function makeSession(durationSeconds: number, now = Date.now()): ReflectionSession {
  const duration = clampDuration(durationSeconds)
  const endsAt = now + duration * 1000
  return {
    id: crypto.randomUUID(),
    startedAt: now,
    endsAt,
    prayerAt: duration > PRAYER_SECONDS ? endsAt - PRAYER_SECONDS * 1000 : undefined,
    durationSeconds: duration,
    status: 'active',
    notes: '',
    createdAt: now,
    updatedAt: now,
  }
}
