import { useEffect, useState } from 'react'
import { ArrowRight, Music2 } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { DurationDial } from '../components/DurationDial'
import { scheduleSessionNotifications } from '../lib/api'
import { getSettings, putSession, putSettings } from '../lib/db'
import { makeSession } from '../lib/time'
import type { AppSettings } from '../types'

export function SetupPage() {
  const navigate = useNavigate()
  const [duration, setDuration] = useState(10 * 60)
  const [settings, setSettings] = useState<AppSettings>()
  const [starting, setStarting] = useState(false)

  useEffect(() => {
    void getSettings().then((value) => { setSettings(value); setDuration(value.lastDurationSeconds) })
  }, [])

  async function startSession() {
    if (!settings || starting) return
    setStarting(true)
    const session = makeSession(duration)
    const nextSettings = { ...settings, lastDurationSeconds: duration }
    await Promise.all([putSession(session), putSettings(nextSettings)])
    void scheduleSessionNotifications(session, nextSettings).catch(() => undefined)
    navigate(`/session/${session.id}`)
  }

  return (
    <div className="stack setup-page">
      <header className="page-heading"><span className="eyebrow">Set your intention</span><h1>How long would you like to pause?</h1><p>Drag around the circle, then fine tune down to the second.</p></header>
      <DurationDial value={duration} onChange={setDuration} />
      <div className="setup-notes">
        <div className="mini-feature"><span>Final 2 minutes</span><strong>{duration > 120 ? 'Reserved for prayer' : 'Prayer phase skipped'}</strong></div>
        <div className="mini-feature"><span>Reflection playlist</span><strong>{settings?.spotifyPlaylistUrl ? <><Music2 size={16} /> Ready in Spotify</> : 'Add one in Settings'}</strong></div>
      </div>
      <button className="primary-button wide" onClick={() => void startSession()} disabled={!settings || starting}>Begin reflection <ArrowRight size={19} /></button>
    </div>
  )
}
