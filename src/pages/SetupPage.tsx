import { useEffect, useState } from 'react'
import { ArrowRight, Clock3, Edit3, Music2 } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { DurationDial } from '../components/DurationDial'
import { PrayerTimingControl } from '../components/PrayerTimingControl'
import { scheduleSessionNotifications } from '../lib/api'
import { getSettings, getUnfinishedSession, putSession, putSettings } from '../lib/db'
import { formatDuration, makeSession, makeUntimedSession } from '../lib/time'
import type { AppSettings, ReflectionSession } from '../types'

export function SetupPage() {
  const navigate = useNavigate()
  const [duration, setDuration] = useState(10 * 60)
  const [settings, setSettings] = useState<AppSettings>()
  const [starting, setStarting] = useState(false)
  const [prayerLead, setPrayerLead] = useState<number | null>(2 * 60)
  const [unfinished, setUnfinished] = useState<ReflectionSession>()

  useEffect(() => {
    void Promise.all([getSettings(), getUnfinishedSession()]).then(([value, active]) => { setSettings(value); setDuration(value.lastDurationSeconds); setPrayerLead(value.defaultPrayerLeadSeconds); setUnfinished(active) })
  }, [])

  async function startSession() {
    if (!settings || starting) return
    setStarting(true)
    const session = makeSession(duration, Date.now(), prayerLead)
    const nextSettings = { ...settings, lastDurationSeconds: duration }
    await Promise.all([putSession(session), putSettings(nextSettings)])
    void scheduleSessionNotifications(session, nextSettings).catch(() => undefined)
    navigate(`/session/${session.id}`)
  }

  async function startUntimed() {
    if (starting) return
    setStarting(true)
    const session = makeUntimedSession()
    await putSession(session)
    navigate(`/session/${session.id}`)
  }

  if (unfinished) return <div className="empty-state"><Clock3 /><h1>A reflection is already waiting.</h1><p>Finish or discard it before beginning another.</p><button className="primary-button" onClick={() => navigate(`/session/${unfinished.id}`)}>Return to reflection</button></div>

  return (
    <div className="stack setup-page">
      <header className="page-heading"><span className="eyebrow">Set your intention</span><h1>How long would you like to pause?</h1><p>Drag around the circle, then fine tune down to the second.</p></header>
      <DurationDial value={duration} onChange={setDuration} />
      <section className="inline-setting"><div><span className="eyebrow">Prayer phase</span><p>{prayerLead === null ? 'No prayer phase for this session.' : prayerLead >= duration ? 'This pause is too short, so the prayer phase will be skipped.' : `Prayer begins with ${formatDuration(prayerLead)} remaining.`}</p></div><PrayerTimingControl value={prayerLead} onChange={setPrayerLead} compact /></section>
      <div className="setup-notes">
        <div className="mini-feature"><span>Prayer</span><strong>{prayerLead !== null && duration > prayerLead ? `${formatDuration(prayerLead)} at the end` : 'Prayer phase skipped'}</strong></div>
        <div className="mini-feature"><span>Reflection playlist</span><strong>{settings?.spotifyPlaylistUrl ? <><Music2 size={16} /> Ready in Spotify</> : 'Add one in Settings'}</strong></div>
      </div>
      <button className="primary-button wide" onClick={() => void startSession()} disabled={!settings || starting}>Begin timed reflection <ArrowRight size={19} /></button>
      <div className="untimed-divider"><span>or</span></div>
      <button className="secondary-button wide" onClick={() => void startUntimed()} disabled={starting}><Edit3 size={19} /> Write without a timer</button>
    </div>
  )
}
