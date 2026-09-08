import { describe, expect, it } from 'vitest'
import { angleFromDuration, clampDuration, durationFromAngle, formatDuration, makeSession, makeUntimedSession, pauseSession, remainingSeconds, resumeSession, statusAt } from '../src/lib/time'

describe('duration helpers', () => {
  it('clamps the timer to one second through thirty minutes', () => {
    expect(clampDuration(0)).toBe(1)
    expect(clampDuration(1801)).toBe(1800)
  })

  it('formats a duration as minutes and seconds', () => {
    expect(formatDuration(1)).toBe('00:01')
    expect(formatDuration(121)).toBe('02:01')
    expect(formatDuration(1800)).toBe('30:00')
  })

  it('round trips representative dial angles', () => {
    for (const seconds of [1, 300, 900, 1799]) {
      expect(durationFromAngle(angleFromDuration(seconds))).toBe(seconds)
    }
  })
})

describe('session state machine', () => {
  it('adds a final prayer phase only above two minutes', () => {
    expect(makeSession(120, 1_000).prayerAt).toBeUndefined()
    expect(makeSession(121, 1_000).prayerAt).toBe(2_000)
  })

  it('uses absolute timestamps to recover the correct phase', () => {
    const session = makeSession(180, 10_000)
    expect(statusAt(session, 20_000)).toBe('active')
    expect(statusAt(session, 70_000)).toBe('prayer')
    expect(statusAt(session, 190_000)).toBe('awaitingSave')
    expect(remainingSeconds(session, 70_250)).toBe(120)
  })

  it('supports custom and skipped prayer phases', () => {
    expect(makeSession(600, 1_000, 300).prayerAt).toBe(301_000)
    expect(makeSession(300, 1_000, 300).prayerAt).toBeUndefined()
    expect(makeSession(600, 1_000, null).prayerAt).toBeUndefined()
  })

  it('freezes and shifts a session when paused and resumed', () => {
    const session = makeSession(600, 1_000, 120)
    const paused = pauseSession(session, 101_000)
    expect(remainingSeconds(paused, 501_000)).toBe(500)
    const resumed = resumeSession(paused, 201_000)
    expect(resumed.endsAt).toBe(701_000)
    expect(resumed.prayerAt).toBe(581_000)
    expect(resumed.status).toBe('active')
  })

  it('creates an untimed recoverable draft', () => {
    expect(makeUntimedSession(1_000)).toMatchObject({ mode: 'untimed', status: 'draft', durationSeconds: 0 })
  })
})
