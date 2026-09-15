import { useEffect, useState } from 'react'
import { ArrowLeft, Save, Trash2 } from 'lucide-react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ScriptureSearch } from '../components/ScriptureSearch'
import { useNotesEditor } from '../hooks/useNotesEditor'
import { deleteSession, getSession, putSession } from '../lib/db'
import { formatDuration } from '../lib/time'
import type { BibleSelection, ReflectionSession } from '../types'

export function ReflectionPage() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const [session, setSession] = useState<ReflectionSession>()
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const notesEditor = useNotesEditor(session?.notes ?? '', updateNotes)
  useEffect(() => { void getSession(id).then(setSession) }, [id])

  function updateNotes(notes: string) {
    if (session) setSession({ ...session, notes })
  }

  async function save() {
    if (!session || saving) return
    setSaving(true)
    setError('')
    try {
      await putSession({ ...session, title: session.title.trim(), updatedAt: Date.now() })
      navigate('/history', { replace: true })
    } catch {
      setError('Your changes could not be saved. Please try again.')
      setSaving(false)
    }
  }

  async function remove() {
    if (!session || !window.confirm('Delete this reflection permanently?')) return
    await deleteSession(session.id)
    navigate('/history', { replace: true })
  }

  if (!session) return <div className="empty-state"><h1>Reflection not found</h1><Link to="/history">Return to journal</Link></div>
  const date = new Date(session.savedAt ?? session.updatedAt)
  return (
    <div className="stack reflection-page">
      <Link className="back-link" to="/history"><ArrowLeft size={17} /> Journal</Link>
      <header className="page-heading"><span className="eyebrow">{date.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}</span><h1>{session.title.trim() || 'Untitled reflection'}</h1><p>{session.mode === 'untimed' ? 'An untimed journal reflection' : `${formatDuration(session.durationSeconds)} of intentional quiet`}</p></header>
      {error && <p className="form-error" role="alert">{error}</p>}
      <label className="title-field"><span className="eyebrow">Title <small>optional</small></span><input maxLength={120} value={session.title} onChange={(event) => setSession({ ...session, title: event.target.value })} placeholder="Give this reflection a title" /></label>
      <label className="notes-editor paper"><span className="eyebrow">Notes</span><textarea ref={notesEditor.textareaRef} value={session.notes} onSelect={notesEditor.rememberSelection} onBlur={notesEditor.rememberSelection} onChange={notesEditor.changeNotes} /></label>
      <ScriptureSearch selection={session.bible} onSelect={(bible: BibleSelection | undefined) => setSession({ ...session, bible })} onInsertQuote={notesEditor.insertQuote} />
      <div className="action-row"><button className="primary-button" disabled={saving} onClick={() => void save()}><Save size={18} /> {saving ? 'Saving…' : 'Save changes'}</button><button className="danger-button" onClick={() => void remove()}><Trash2 size={18} /> Delete</button></div>
    </div>
  )
}
