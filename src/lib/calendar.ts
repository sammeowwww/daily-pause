import type { ReflectionSession } from '../types'

export function localDateKey(value: Date | number): string {
  const date = typeof value === 'number' ? new Date(value) : value
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-')
}

export function startOfWeek(value: Date): Date {
  return new Date(value.getFullYear(), value.getMonth(), value.getDate() - value.getDay())
}

export function addDays(value: Date, days: number): Date {
  return new Date(value.getFullYear(), value.getMonth(), value.getDate() + days)
}

export function daysInWeek(value: Date): Date[] {
  const start = startOfWeek(value)
  return Array.from({ length: 7 }, (_, index) => addDays(start, index))
}

export function canNavigateToNextWeek(selected: Date, today = new Date()): boolean {
  return startOfWeek(selected).getTime() < startOfWeek(today).getTime()
}

export function shiftSelectedWeek(selected: Date, amount: -1 | 1, today = new Date()): Date {
  if (amount === 1 && !canNavigateToNextWeek(selected, today)) return selected
  return addDays(selected, amount * 7)
}

export function groupSavedReflections(sessions: ReflectionSession[]): Map<string, ReflectionSession[]> {
  const grouped = new Map<string, ReflectionSession[]>()
  for (const session of sessions.filter((item) => item.status === 'saved')) {
    const key = localDateKey(session.savedAt ?? session.updatedAt)
    const entries = grouped.get(key) ?? []
    entries.push(session)
    grouped.set(key, entries)
  }
  for (const entries of grouped.values()) entries.sort((a, b) => (b.savedAt ?? b.updatedAt) - (a.savedAt ?? a.updatedAt))
  return grouped
}

export function formatWeekRange(value: Date, locale?: string): string {
  const [start, , , , , , end] = daysInWeek(value)
  const month = new Intl.DateTimeFormat(locale, { month: 'long' })
  if (start.getFullYear() !== end.getFullYear()) {
    return `${month.format(start)} ${start.getDate()}, ${start.getFullYear()} – ${month.format(end)} ${end.getDate()}, ${end.getFullYear()}`
  }
  if (start.getMonth() !== end.getMonth()) {
    return `${month.format(start)} ${start.getDate()} – ${month.format(end)} ${end.getDate()}, ${end.getFullYear()}`
  }
  return `${month.format(start)} ${start.getDate()}–${end.getDate()}, ${end.getFullYear()}`
}
