import { useEffect, useRef, useState } from 'react'
import { Check, ExternalLink, Music2, Pause, PauseCircle, Play, Save, Square } from 'lucide-react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ScriptureSearch } from '../components/ScriptureSearch'
import { cancelSessionNotifications, scheduleSessionNotifications } from '../lib/api'
import { deleteSession, getSession, getSettings, putSession } from '../lib/db'
import { formatDuration, pauseSession, remainingSeconds, resumeSession, statusAt } from '../lib/time'
import type { AppSettings, BibleSelection, ReflectionSession } from '../types'

export function SessionPage() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const [session, setSession] = useState<ReflectionSession>()
  const [settings, setSettings] = useState<AppSettings>()
  const [now, setNow] = useState(Date.now())
  const [endOpen, setEndOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState('')
  const notesRef = useRef<HTMLTextAreaElement>(null)
  const cursorRef = useRef({ start: 0, end: 0 })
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
    if (!session || session.mode === 'untimed') return
    const nextStatus = statusAt(session, now)
    if (nextStatus !== session.status) {
      const updated = { ...session, status: nextStatus, updatedAt: now }
      setSession(updated)
      void putSession(updated)
    }
    if (lastPhase.current && lastPhase.current !== nextStatus && nextStatus !== 'paused' && 'vibrate' in navigator) navigator.vibrate?.([100, 80, 100])
    lastPhase.current = nextStatus
  }, [now, session])

  function update(patch: Partial<ReflectionSession>) {
    if (!session) return
    const updated = { ...session, ...patch, updatedAt: Date.now() }
    setSession(updated)
    void putSession(updated)
  }

  function rememberCursor() {
    const textarea = notesRef.current
    if (textarea) cursorRef.current = { start: textarea.selectionStart, end: textarea.selectionEnd }
  }

  function insertQuote(quote: string) {
    if (!session) return
    const { start, end } = cursorRef.current
    const prefix = start > 0 && !session.notes.slice(0, start).endsWith('\n') ? '\n\n' : ''
    const suffix = end < session.notes.length && !session.notes.slice(end).startsWith('\n') ? '\n\n' : ''
    const insertion = `${prefix}${quote}${suffix}`
    const notes = session.notes.slice(0, start) + insertion + session.notes.slice(end)
    const caret = start + insertion.length
    cursorRef.current = { start: caret, end: caret }
    update({ notes })
    window.requestAnimationFrame(() => { notesRef.current?.focus(); notesRef.current?.setSelectionRange(caret, caret) })
  }

  async function finish() {
    if (!session || saving) return
    setSaving(true)
    setSaveError('')
    const saved: ReflectionSession = {
      ...session,
      title: session.title.trim(),
      bible: session.bible ? { ...session.bible, cachedText: undefined } : undefined,
      status: 'saved',
      savedAt: Date.now(),
      pausedAt: undefined,
      statusBeforePause: undefined,
      updatedAt: Date.now(),
    }
    try {
      await putSession(saved)
      navigate('/history', { replace: true })
    } catch {
      setSaveError('Your reflection could not be saved. Please try again.')
      setSaving(false)
    }
  }

  async function pauseTimer() {
    if (!session || !settings) return
    const paused = pauseSession(session)
    setSession(paused)
    await putSession(paused)
    await cancelSessionNotifications(session.id, settings.installationId).catch(() => undefined)
  }

  async function resumeTimer() {
    if (!session || !settings) return
    const resumed = resumeSession(session)
    setSession(resumed)
    await putSession(resumed)
    await scheduleSessionNotifications(resumed, settings).catch(() => undefined)
  }

  async function endEarly() {
    if (!session || !settings) return
    await cancelSessionNotifications(session.id, settings.installationId).catch(() => undefined)
    const ended = { ...session, status: 'awaitingSave' as const, endsAt: Date.now(), pausedAt: undefined, statusBeforePause: undefined, updatedAt: Date.now() }
    setSession(ended)
    await putSession(ended)
    setEndOpen(false)
  }

  async function discard() {
    if (!session) return
    if (settings) await cancelSessionNotifications(session.id, settings.installationId).catch(() => undefined)
    await deleteSession(session.id)
    navigate('/', { replace: true })
  }

  if (!session) return <div className="empty-state"><PauseCircle /><h1>Reflection not found</h1><Link to="/">Return home</Link></div>

  const untimed = session.mode === 'untimed'
  const remaining = remainingSeconds(session, now)
  const isPrayer = session.status === 'prayer'
  const isPaused = session.status === 'paused'
  const isComplete = session.status === 'awaitingSave'

  return (
    <div className={`stack session-page ${isPrayer ? 'prayer-phase' : ''}`}>
      <header className="session-header">
        <div><span className="eyebrow">{untimed ? 'Untimed reflection' : isComplete ? 'Time is complete' : isPaused ? 'Pause is paused' : isPrayer ? 'A time to pray' : 'Your quiet pause'}</span>{untimed ? <h1>Write what is on your heart.</h1> : <div className="countdown" aria-live="polite">{formatDuration(remaining)}</div>}</div>
        {!untimed && !isComplete && <div className="session-controls">{isPaused ? <button className="icon-button" onClick={() => void resumeTimer()} aria-label="Resume timer"><Play /></button> : <button className="icon-button" onClick={() => void pauseTimer()} aria-label="Pause timer"><Pause /></button>}<button className="icon-button danger-icon" onClick={() => setEndOpen(true)} aria-label="End session early"><Square size={19} /></button></div>}
      </header>

      {isPaused && <aside className="paused-callout"><Pause size={22} /><div><h2>Your timer is paused.</h2><p>Your writing is still saved. Resume whenever you are ready.</p></div></aside>}
      {isPrayer && <aside className="prayer-callout"><span>Final moments</span><h2>Bring the day before God.</h2><p>Offer what is weighing on you, give thanks, and make space to listen.</p></aside>}
      {isComplete && <aside className="complete-callout"><Check /><div><h2>Your time is complete.</h2><p>There is no rush. Finish writing, then save when you are ready.</p></div></aside>}
      {saveError && <p className="form-error" role="alert">{saveError}</p>}
      {settings?.spotifyPlaylistUrl && <a className="spotify-button" href={settings.spotifyPlaylistUrl} target="_blank" rel="noreferrer"><Music2 size={19} /><span>Open reflection playlist</span><ExternalLink size={16} /></a>}

      <label className="title-field"><span className="eyebrow">Title <small>optional</small></span><input maxLength={120} value={session.title} onChange={(event) => update({ title: event.target.value })} placeholder="Give this reflection a title" /></label>
      <label className="notes-editor"><span className="eyebrow">Your reflection</span><textarea ref={notesRef} value={session.notes} onSelect={rememberCursor} onBlur={rememberCursor} onChange={(event) => { cursorRef.current = { start: event.target.selectionStart, end: event.target.selectionEnd }; update({ notes: event.target.value }) }} placeholder="What is on your heart today? You can also paste a lyric and add its song or artist here…" /><small className="notes-save-status">Saved privately on this device as you type.</small></label>
      <ScriptureSearch selection={session.bible} onSelect={(bible: BibleSelection | undefined) => update({ bible })} onInsertQuote={insertQuote} />
      {(untimed || isComplete) && <button className="primary-button wide" disabled={saving} onClick={() => void finish()}><Save size={19} /> {saving ? 'Saving…' : 'Save reflection'}</button>}
      {untimed && <button className="danger-button wide" onClick={() => setEndOpen(true)}>Discard draft</button>}

      {endOpen && <div className="modal-backdrop" role="presentation"><div className="modal" role="dialog" aria-modal="true" aria-labelledby="end-title"><span className="eyebrow">{untimed ? 'Discard this draft?' : 'End this pause?'}</span><h2 id="end-title">{untimed ? 'Your writing will be deleted.' : 'Your writing will be kept.'}</h2><p>{untimed ? 'This cannot be undone.' : 'The timer and alerts will stop. You can finish your notes and save the reflection.'}</p><div className="stack compact">{!untimed && <button className="primary-button" onClick={() => void endEarly()}>End pause and keep notes</button>}<button className="danger-button" onClick={() => void discard()}>Discard reflection</button><button className="text-button" onClick={() => setEndOpen(false)}>Continue reflecting</button></div></div></div>}
    </div>
  )
}
