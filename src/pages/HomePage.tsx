import { useEffect, useMemo, useRef, useState } from 'react'
import { BookOpen, ChevronLeft, ChevronRight, Clock3, History, Play, Plus } from 'lucide-react'
import { Link } from 'react-router-dom'
import { canNavigateToNextWeek, daysInWeek, formatWeekRange, groupSavedReflections, localDateKey, shiftSelectedWeek } from '../lib/calendar'
import { getSessions, getUnfinishedSession } from '../lib/db'
import { formatDuration } from '../lib/time'
import type { ReflectionSession } from '../types'

export function HomePage() {
  const todayRef = useRef(new Date())
  const touchStart = useRef<number | undefined>(undefined)
  const [selectedDate, setSelectedDate] = useState(todayRef.current)
  const [unfinished, setUnfinished] = useState<ReflectionSession>()
  const [sessions, setSessions] = useState<ReflectionSession[]>([])

  useEffect(() => {
    void Promise.all([getUnfinishedSession(), getSessions()]).then(([active, all]) => {
      setUnfinished(active)
      setSessions(all)
    })
  }, [])

  const grouped = useMemo(() => groupSavedReflections(sessions), [sessions])
  const week = useMemo(() => daysInWeek(selectedDate), [selectedDate])
  const selectedEntries = grouped.get(localDateKey(selectedDate)) ?? []
  const isToday = localDateKey(selectedDate) === localDateKey(todayRef.current)

  function moveWeek(amount: -1 | 1) {
    setSelectedDate((current) => shiftSelectedWeek(current, amount, todayRef.current))
  }

  function finishSwipe(clientX: number) {
    if (touchStart.current == null) return
    const distance = clientX - touchStart.current
    touchStart.current = undefined
    if (Math.abs(distance) < 44) return
    moveWeek(distance > 0 ? -1 : 1)
  }

  return (
    <div className="home-page calendar-home">
      <section className="journal-calendar" aria-labelledby="journal-calendar-title">
        <div className="calendar-heading">
          <div><span className="eyebrow">Your private journal</span><h1 id="journal-calendar-title">Reflect, day by day.</h1></div>
          <Link className="calendar-history-link" to="/history" aria-label="View all past reflections"><History size={19} /></Link>
        </div>

        <div className="week-heading"><button className="icon-button small" onClick={() => moveWeek(-1)} aria-label="Previous week"><ChevronLeft size={19} /></button><strong>{formatWeekRange(selectedDate)}</strong><button className="icon-button small" disabled={!canNavigateToNextWeek(selectedDate, todayRef.current)} onClick={() => moveWeek(1)} aria-label="Next week"><ChevronRight size={19} /></button></div>

        <div className="week-strip" onTouchStart={(event) => { touchStart.current = event.changedTouches[0]?.clientX }} onTouchEnd={(event) => finishSwipe(event.changedTouches[0]?.clientX ?? 0)}>
          {week.map((date) => {
            const key = localDateKey(date)
            const count = grouped.get(key)?.length ?? 0
            const selected = key === localDateKey(selectedDate)
            return <button key={key} className={`calendar-day${selected ? ' selected' : ''}${count ? ' journaled' : ''}`} aria-pressed={selected} aria-label={`${date.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}, ${count ? `${count} saved ${count === 1 ? 'reflection' : 'reflections'}` : 'no saved reflections'}`} onClick={() => setSelectedDate(date)}><span>{date.toLocaleDateString(undefined, { weekday: 'short' }).slice(0, 2)}</span><strong>{date.getDate()}</strong><i aria-hidden="true">{count > 1 ? count : ''}</i></button>
          })}
        </div>
      </section>

      <section className="day-reflections" aria-labelledby="selected-day-heading">
        <div className="section-heading"><div><span className="eyebrow">{isToday ? 'Today' : selectedDate.toLocaleDateString(undefined, { weekday: 'long' })}</span><h2 id="selected-day-heading">{selectedDate.toLocaleDateString(undefined, { month: 'long', day: 'numeric' })}</h2></div><span className="entry-count">{selectedEntries.length} {selectedEntries.length === 1 ? 'entry' : 'entries'}</span></div>

        {selectedEntries.length ? <div className="daily-entry-list">{selectedEntries.map((session) => {
          const savedDate = new Date(session.savedAt ?? session.updatedAt)
          return <Link className="daily-entry-card" to={`/reflection/${session.id}`} key={session.id}><span className="entry-icon"><BookOpen size={19} /></span><div className="entry-copy"><div className="row-between"><strong>{session.title.trim() || 'Untitled reflection'}</strong><time>{savedDate.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}</time></div><div className="entry-meta"><span>{session.mode === 'untimed' ? 'Untimed' : formatDuration(session.durationSeconds)}</span>{session.bible && <span>{session.bible.canonical}</span>}</div><p>{session.notes || 'A quiet reflection without written notes.'}</p></div><ChevronRight size={18} aria-hidden="true" /></Link>
        })}</div> : <div className="calendar-empty"><Clock3 size={24} /><h3>No reflection saved.</h3><p>This day is still an open page.</p></div>}
      </section>

      <Link className={unfinished ? 'home-fab resume' : 'home-fab'} to={unfinished ? `/session/${unfinished.id}` : '/new'}>{unfinished ? <Play size={19} /> : <Plus size={21} />}<span>{unfinished ? 'Resume reflection' : 'New reflection'}</span></Link>
    </div>
  )
}
