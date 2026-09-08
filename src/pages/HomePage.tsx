import { useEffect, useState } from 'react'
import { ArrowRight, BookHeart, Clock3, Feather } from 'lucide-react'
import { Link } from 'react-router-dom'
import { getSessions, getUnfinishedSession } from '../lib/db'
import { formatDuration } from '../lib/time'
import type { ReflectionSession } from '../types'

export function HomePage() {
  const [unfinished, setUnfinished] = useState<ReflectionSession>()
  const [latest, setLatest] = useState<ReflectionSession>()

  useEffect(() => {
    void Promise.all([getUnfinishedSession(), getSessions()]).then(([active, sessions]) => {
      setUnfinished(active)
      setLatest(sessions.find((session) => session.status === 'saved'))
    })
  }, [])

  return (
    <div className="stack home-page">
      <section className="hero">
        <span className="eyebrow"><Feather size={16} /> Make room to be still</span>
        <h1>A quiet moment<br />for what matters.</h1>
        <p>Set aside the noise, reflect honestly, and end in prayer.</p>
        <Link className="primary-button" to="/new"><Clock3 size={19} /> Begin or write a reflection</Link>
      </section>

      {unfinished && (
        <Link className="resume-card" to={`/session/${unfinished.id}`}>
          <div><span className="eyebrow">Your reflection is waiting</span><h2>{unfinished.status === 'awaitingSave' ? 'Finish and save your notes' : unfinished.mode === 'untimed' ? 'Continue writing your reflection' : unfinished.status === 'paused' ? 'Resume your paused reflection' : 'Return to your pause'}</h2></div>
          <ArrowRight aria-hidden="true" />
        </Link>
      )}

      <section className="daily-thought">
        <BookHeart size={24} />
        <div><span className="eyebrow">A gentle reminder</span><blockquote>“Be still, and know that I am God.”</blockquote><cite>Psalm 46:10</cite></div>
      </section>

      {latest && (
        <section className="latest-reflection">
          <div className="section-heading"><div><span className="eyebrow">From your journal</span><h2>Your latest reflection</h2></div><Link to="/history" className="text-link">View all</Link></div>
          <Link className="reflection-preview" to={`/reflection/${latest.id}`}>
            <div className="row-between"><strong>{latest.title.trim() || 'Untitled reflection'}</strong><span>{latest.mode === 'untimed' ? 'Untimed' : formatDuration(latest.durationSeconds)}</span></div>
            <small>{new Date(latest.savedAt ?? latest.updatedAt).toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' })}</small>
            {latest.bible && <small>{latest.bible.canonical}</small>}
            <p>{latest.notes || 'A quiet reflection without written notes.'}</p>
          </Link>
        </section>
      )}
    </div>
  )
}
