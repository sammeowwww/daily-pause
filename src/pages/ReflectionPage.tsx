import { useEffect, useState } from 'react'
import { ArrowLeft, Save, Trash2 } from 'lucide-react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ScriptureSearch } from '../components/ScriptureSearch'
import { deleteSession, getSession, putSession } from '../lib/db'
import { formatDuration } from '../lib/time'
import type { ReflectionSession } from '../types'

export function ReflectionPage() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const [session, setSession] = useState<ReflectionSession>()
  const [saved, setSaved] = useState(false)
  useEffect(() => { void getSession(id).then(setSession) }, [id])

  async function save() {
    if (!session) return
    const updated = { ...session, updatedAt: Date.now() }
    await putSession(updated)
    setSession(updated)
    setSaved(true)
    window.setTimeout(() => setSaved(false), 1600)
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
      <header className="page-heading"><span className="eyebrow">{date.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}</span><h1>Your reflection</h1><p>{formatDuration(session.durationSeconds)} of intentional quiet</p></header>
      <ScriptureSearch selection={session.bible} readOnly />
      <label className="notes-editor paper"><span className="eyebrow">Notes</span><textarea value={session.notes} onChange={(e) => setSession({ ...session, notes: e.target.value })} /></label>
      <div className="action-row"><button className="primary-button" onClick={() => void save()}><Save size={18} /> {saved ? 'Saved' : 'Save changes'}</button><button className="danger-button" onClick={() => void remove()}><Trash2 size={18} /> Delete</button></div>
    </div>
  )
}
