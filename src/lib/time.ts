import type { ReflectionSession, SessionStatus } from '../types'

export const MAX_DURATION_SECONDS = 30 * 60
export const PRAYER_SECONDS = 2 * 60
export const MAX_PRAYER_LEAD_SECONDS = MAX_DURATION_SECONDS - 1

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
  if (['draft', 'paused', 'saved', 'cancelled', 'awaitingSave'].includes(session.status)) {
    return session.status
  }
  if (!session.endsAt || now >= session.endsAt) return 'awaitingSave'
  if (session.prayerAt && now >= session.prayerAt) return 'prayer'
  return 'active'
}

export function remainingSeconds(session: ReflectionSession, now = Date.now()): number {
  if (!session.endsAt) return 0
  const comparisonTime = session.status === 'paused' && session.pausedAt ? session.pausedAt : now
  return Math.max(0, Math.ceil((session.endsAt - comparisonTime) / 1000))
}

export function clampPrayerLead(seconds: number): number {
  return Math.min(MAX_PRAYER_LEAD_SECONDS, Math.max(1, Math.round(seconds)))
}

export function makeSession(durationSeconds: number, now = Date.now(), prayerLeadSeconds: number | null = PRAYER_SECONDS): ReflectionSession {
  const duration = clampDuration(durationSeconds)
  const endsAt = now + duration * 1000
  const prayerLead = prayerLeadSeconds == null ? null : clampPrayerLead(prayerLeadSeconds)
  return {
    id: crypto.randomUUID(),
    mode: 'timed',
    title: '',
    startedAt: now,
    endsAt,
    prayerAt: prayerLead != null && duration > prayerLead ? endsAt - prayerLead * 1000 : undefined,
    prayerLeadSeconds: prayerLead,
    durationSeconds: duration,
    status: 'active',
    notes: '',
    createdAt: now,
    updatedAt: now,
  }
}

export function makeUntimedSession(now = Date.now()): ReflectionSession {
  return {
    id: crypto.randomUUID(),
    mode: 'untimed',
    title: '',
    startedAt: now,
    durationSeconds: 0,
    status: 'draft',
    notes: '',
    createdAt: now,
    updatedAt: now,
  }
}

export function pauseSession(session: ReflectionSession, now = Date.now()): ReflectionSession {
  const phase = statusAt(session, now)
  if (session.mode !== 'timed' || (phase !== 'active' && phase !== 'prayer')) return session
  return { ...session, status: 'paused', statusBeforePause: phase, pausedAt: now, updatedAt: now }
}

export function resumeSession(session: ReflectionSession, now = Date.now()): ReflectionSession {
  if (session.mode !== 'timed' || session.status !== 'paused' || !session.pausedAt || !session.endsAt) return session
  const shift = Math.max(0, now - session.pausedAt)
  return {
    ...session,
    status: session.statusBeforePause ?? 'active',
    endsAt: session.endsAt + shift,
    prayerAt: session.prayerAt ? session.prayerAt + shift : undefined,
    pausedAt: undefined,
    statusBeforePause: undefined,
    updatedAt: now,
  }
}
