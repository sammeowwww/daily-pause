import { useEffect, useRef, useState } from 'react'
import { Check, ExternalLink, Music2, PauseCircle, Save, X } from 'lucide-react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ScriptureSearch } from '../components/ScriptureSearch'
import { cancelSessionNotifications } from '../lib/api'
import { deleteSession, getSession, getSettings, putSession } from '../lib/db'
import { formatDuration, remainingSeconds, statusAt } from '../lib/time'
import type { AppSettings, BibleSelection, ReflectionSession } from '../types'

export function SessionPage() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const [session, setSession] = useState<ReflectionSession>()
  const [settings, setSettings] = useState<AppSettings>()
  const [now, setNow] = useState(Date.now())
  const [cancelOpen, setCancelOpen] = useState(false)
  const lastPhase = useRef<string | undefined>(undefined)

  useEffect(() => {
    void Promise.all([getSession(id), getSettings()]).then(([stored, appSettings]) => {
      setSession(stored)
      setSettings(appSettings)
    })
  }, [id])

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 250)
    return () => window.clearInterval(timer)
  }, [])

  useEffect(() => {
    if (!session) return
    const nextStatus = statusAt(session, now)
    if (nextStatus !== session.status) {
      const updated = { ...session, status: nextStatus, updatedAt: now }
      setSession(updated)
      void putSession(updated)
    }
    if (lastPhase.current && lastPhase.current !== nextStatus && 'vibrate' in navigator) navigator.vibrate?.([100, 80, 100])
    lastPhase.current = nextStatus
  }, [now, session])

  function update(patch: Partial<ReflectionSession>) {
    if (!session) return
    const updated = { ...session, ...patch, updatedAt: Date.now() }
    setSession(updated)
    void putSession(updated)
  }

  async function finish() {
    if (!session) return
    const saved: ReflectionSession = {
      ...session,
      bible: session.bible ? { ...session.bible, cachedText: undefined } : undefined,
      status: 'saved',
      savedAt: Date.now(),
      updatedAt: Date.now(),
    }
    await putSession(saved)
    navigate(`/reflection/${saved.id}`, { replace: true })
  }

  async function cancel(keep: boolean) {
    if (!session || !settings) return
    void cancelSessionNotifications(session.id, settings.installationId).catch(() => undefined)
    if (keep) {
      update({ status: 'awaitingSave', endsAt: Date.now() })
      setCancelOpen(false)
    } else {
      await deleteSession(session.id)
      navigate('/', { replace: true })
    }
  }

  if (!session) return <div className="empty-state"><PauseCircle /><h1>Reflection not found</h1><Link to="/">Return home</Link></div>

  const remaining = remainingSeconds(session, now)
  const isPrayer = session.status === 'prayer'
  const isComplete = session.status === 'awaitingSave'

  return (
    <div className={`stack session-page ${isPrayer ? 'prayer-phase' : ''}`}>
      <header className="session-header">
        <div><span className="eyebrow">{isComplete ? 'Time is complete' : isPrayer ? 'A time to pray' : 'Your quiet pause'}</span><div className="countdown" aria-live="polite">{formatDuration(remaining)}</div></div>
        {!isComplete && <button className="icon-button" onClick={() => setCancelOpen(true)} aria-label="End session early"><X /></button>}
      </header>

      {isPrayer && <aside className="prayer-callout"><span>Final moments</span><h2>Bring the day before God.</h2><p>Offer what is weighing on you, give thanks, and make space to listen.</p></aside>}
      {isComplete && <aside className="complete-callout"><Check /><div><h2>Your time is complete.</h2><p>There is no rush. Finish writing, then save when you are ready.</p></div></aside>}

      {settings?.spotifyPlaylistUrl && (
        <a className="spotify-button" href={settings.spotifyPlaylistUrl} target="_blank" rel="noreferrer"><Music2 size={19} /><span>Open reflection playlist</span><ExternalLink size={16} /></a>
      )}

      <label className="notes-editor">
        <span className="eyebrow">Your reflection</span>
        <textarea value={session.notes} onChange={(event) => update({ notes: event.target.value })} placeholder="What is on your heart today? You can also paste a lyric and add its song or artist here…" />
        <small>Saved privately on this device as you type.</small>
      </label>

      <ScriptureSearch selection={session.bible} onSelect={(bible: BibleSelection | undefined) => update({ bible })} />

      {isComplete && <button className="primary-button wide" onClick={() => void finish()}><Save size={19} /> Save reflection</button>}

      {cancelOpen && (
        <div className="modal-backdrop" role="presentation">
          <div className="modal" role="dialog" aria-modal="true" aria-labelledby="cancel-title">
            <span className="eyebrow">End this pause?</span><h2 id="cancel-title">Keep what you have written?</h2><p>You can keep these notes open to finish and save, or discard this session completely.</p>
            <div className="stack compact"><button className="primary-button" onClick={() => void cancel(true)}>Keep notes</button><button className="danger-button" onClick={() => void cancel(false)}>Discard session</button><button className="text-button" onClick={() => setCancelOpen(false)}>Continue reflecting</button></div>
          </div>
        </div>
      )}
    </div>
  )
}
