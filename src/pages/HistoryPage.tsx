import { useEffect, useState } from 'react'
import { BookOpen, ChevronRight, History, Home } from 'lucide-react'
import { Link } from 'react-router-dom'
import { getSessions } from '../lib/db'
import { formatDuration } from '../lib/time'
import type { ReflectionSession } from '../types'
import { searchReflections } from '../lib/journalSearch'

export function HistoryPage() {
  const [sessions, setSessions] = useState<ReflectionSession[]>([])
  const [query, setQuery] = useState('')
  const results = searchReflections(sessions, query)
  useEffect(() => { void getSessions().then((all) => setSessions(all.filter((item) => item.status === 'saved'))) }, [])

  return (
    <div className="stack history-page">
      <header className="page-heading"><span className="eyebrow">Your private journal</span><h1>Past reflections</h1><p>A record of the moments you chose to slow down.</p></header>
      <div className="journal-search">
        <label htmlFor="journal-search">Search reflections</label>
        <div className="search-row">
          <input id="journal-search" type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search words or Scripture references" />
          {query && <button type="button" className="text-button" onClick={() => setQuery('')}>Clear</button>}
        </div>
        <p role="status">{results.length} {results.length === 1 ? 'reflection' : 'reflections'}{query.trim() ? ' found' : ''}</p>
      </div>
      {sessions.length === 0 ? (
        <div className="empty-state"><History /><h2>Your journal is quiet for now.</h2><p>Saved reflections will appear here.</p><Link className="secondary-button" to="/new">Begin your first pause</Link></div>
      ) : results.length === 0 ? (
        <div className="empty-state"><h2>No matching reflections</h2><p>Try different words or clear your search.</p></div>
      ) : (
        <div className="timeline">
          {results.map((session) => (
            <Link className="timeline-item" to={`/reflection/${session.id}`} key={session.id}>
              <div className="timeline-date"><strong>{new Date(session.savedAt ?? session.updatedAt).toLocaleDateString(undefined, { day: '2-digit' })}</strong><span>{new Date(session.savedAt ?? session.updatedAt).toLocaleDateString(undefined, { month: 'short' })}</span></div>
              <div className="timeline-copy"><div className="row-between"><strong>{session.title.trim() || 'Untitled reflection'}</strong><span>{session.mode === 'untimed' ? 'Untimed' : formatDuration(session.durationSeconds)}</span></div><small>{new Date(session.savedAt ?? session.updatedAt).toLocaleDateString(undefined, { weekday: 'long', year: 'numeric' })}</small>{session.bible && <small><BookOpen size={13} /> {session.bible.canonical}</small>}<p>{session.notes || 'A quiet reflection without written notes.'}</p></div>
              <ChevronRight size={19} />
            </Link>
          ))}
        </div>
      )}
      <Link className="home-fab" to="/"><Home size={19} /><span>Home</span></Link>
    </div>
  )
}
