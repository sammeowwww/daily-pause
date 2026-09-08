import { describe, expect, it } from 'vitest'
import { canNavigateToNextWeek, daysInWeek, formatWeekRange, groupSavedReflections, localDateKey, shiftSelectedWeek, startOfWeek } from '../src/lib/calendar'
import { makeSession, makeUntimedSession } from '../src/lib/time'

describe('journal calendar', () => {
  it('builds Sunday-first weeks across month and leap-day boundaries', () => {
    expect(startOfWeek(new Date(2024, 1, 29))).toEqual(new Date(2024, 1, 25))
    expect(daysInWeek(new Date(2024, 1, 29)).map(localDateKey)).toEqual(['2024-02-25', '2024-02-26', '2024-02-27', '2024-02-28', '2024-02-29', '2024-03-01', '2024-03-02'])
    expect(formatWeekRange(new Date(2026, 11, 31), 'en-US')).toBe('December 27, 2026 – January 2, 2027')
  })

  it('blocks future weeks while allowing a past week to advance', () => {
    const today = new Date(2026, 8, 8)
    expect(canNavigateToNextWeek(today, today)).toBe(false)
    expect(shiftSelectedWeek(today, 1, today)).toEqual(today)
    expect(localDateKey(shiftSelectedWeek(new Date(2026, 8, 1), 1, today))).toBe('2026-09-08')
  })

  it('groups saved entries by local day, newest first, and excludes drafts', () => {
    const older = { ...makeSession(60, 1_000), id: 'older', status: 'saved' as const, savedAt: new Date(2026, 8, 8, 9).getTime() }
    const newer = { ...makeSession(60, 2_000), id: 'newer', status: 'saved' as const, savedAt: new Date(2026, 8, 8, 18).getTime() }
    const draft = makeUntimedSession(new Date(2026, 8, 8, 20).getTime())
    const grouped = groupSavedReflections([older, draft, newer])
    expect(grouped.get('2026-09-08')?.map((item) => item.id)).toEqual([newer.id, older.id])
    expect([...grouped.values()].flat()).not.toContain(draft)
  })
})
