import { useEffect, useRef, useState } from 'react'
import { Bell, BellOff, Check, Clock3, Download, ExternalLink, LockKeyhole, Music2, Smartphone, Upload } from 'lucide-react'
import { PrayerTimingControl } from '../components/PrayerTimingControl'
import { createBackup, downloadBackup, parseBackup } from '../lib/backup'
import { disablePush, enablePush } from '../lib/api'
import { getSessions, getSettings, putSettings, replaceAllData } from '../lib/db'
import { normalizeSpotifyPlaylistUrl } from '../lib/validation'
import type { AppSettings } from '../types'

export function SettingsPage() {
  const [settings, setSettings] = useState<AppSettings>()
  const [playlist, setPlaylist] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)

  useEffect(() => { void getSettings().then((value) => { setSettings(value); setPlaylist(value.spotifyPlaylistUrl); applyAppearance(value.appearance) }) }, [])

  function applyAppearance(appearance: AppSettings['appearance']) {
    document.documentElement.dataset.theme = appearance === 'system' ? '' : appearance
  }

  async function update(next: AppSettings, success?: string) {
    setSettings(next)
    await putSettings(next)
    if (success) { setMessage(success); window.setTimeout(() => setMessage(''), 1800) }
  }

  async function savePlaylist() {
    if (!settings) return
    const normalized = normalizeSpotifyPlaylistUrl(playlist)
    if (normalized === null) { setError('Enter a Spotify playlist link, not a song or album link.'); return }
    setError('')
    setPlaylist(normalized)
    await update({ ...settings, spotifyPlaylistUrl: normalized }, 'Playlist saved')
  }

  async function toggleNotifications() {
    if (!settings) return
    setError('')
    try {
      if (settings.notificationsEnabled) {
        await disablePush(settings)
        await update({ ...settings, notificationsEnabled: false }, 'Notifications turned off')
      } else {
        await enablePush(settings)
        await update({ ...settings, notificationsEnabled: true }, 'Notifications are ready')
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Notifications could not be changed.')
    }
  }

  async function exportData() {
    if (!settings) return
    downloadBackup(createBackup(settings, await getSessions()))
    setMessage('Backup created')
  }

  async function importData(file?: File) {
    if (!file || !window.confirm('Replace the journal on this device with this backup?')) return
    try {
      const backup = parseBackup(JSON.parse(await file.text()))
      await replaceAllData(backup.settings, backup.sessions)
      setSettings(backup.settings)
      setPlaylist(backup.settings.spotifyPlaylistUrl)
      setMessage('Backup restored')
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'The backup could not be read.')
    }
  }

  if (!settings) return <div className="empty-state">Loading settings…</div>

  return (
    <div className="stack settings-page">
      <header className="page-heading"><span className="eyebrow">Make it yours</span><h1>Settings</h1><p>Music, reminders, appearance, and your local journal data.</p></header>
      {message && <div className="toast" role="status"><Check size={17} /> {message}</div>}
      {error && <p className="form-error" role="alert">{error}</p>}

      <section className="settings-card"><div className="settings-title"><Music2 /><div><h2>Reflection playlist</h2><p>Paste one Spotify playlist to keep close during sessions.</p></div></div><input value={playlist} onChange={(e) => setPlaylist(e.target.value)} placeholder="https://open.spotify.com/playlist/…" aria-label="Spotify playlist URL" /><button className="secondary-button" onClick={() => void savePlaylist()}>Save playlist</button></section>

      <section className="settings-card"><div className="settings-title">{settings.notificationsEnabled ? <Bell /> : <BellOff />}<div><h2>Prayer and ending alerts</h2><p>On iPhone, install Daily Pause to the Home Screen before enabling notifications.</p></div></div><button className="secondary-button" onClick={() => void toggleNotifications()}>{settings.notificationsEnabled ? 'Turn notifications off' : 'Enable notifications'}</button></section>

      <section className="settings-card"><div className="settings-title"><Clock3 /><div><h2>Default prayer timing</h2><p>Choose how much time remains when prayer begins. You can override this for one session on the pause screen.</p></div></div><PrayerTimingControl value={settings.defaultPrayerLeadSeconds} onChange={(defaultPrayerLeadSeconds) => void update({ ...settings, defaultPrayerLeadSeconds }, 'Prayer timing saved')} /></section>

      <section className="settings-card"><div className="settings-title"><Smartphone /><div><h2>Appearance</h2><p>Follow your iPhone, or choose a theme here.</p></div></div><div className="segmented" role="group" aria-label="Appearance">{(['system', 'light', 'dark'] as const).map((appearance) => <button key={appearance} className={settings.appearance === appearance ? 'selected' : ''} onClick={() => { const next = { ...settings, appearance }; applyAppearance(appearance); void update(next) }}>{appearance}</button>)}</div></section>

      <section className="settings-card"><div className="settings-title"><LockKeyhole /><div><h2>Your journal data</h2><p>Reflections live only in this browser. Create a backup before clearing Safari data or changing phones.</p></div></div><div className="action-row"><button className="secondary-button" onClick={() => void exportData()}><Download size={17} /> Export</button><button className="secondary-button" onClick={() => fileRef.current?.click()}><Upload size={17} /> Import</button></div><input ref={fileRef} className="visually-hidden" type="file" accept="application/json,.json" onChange={(e) => void importData(e.target.files?.[0])} /></section>

      <section className="legal-card"><h2>Scripture attribution</h2><p>Scripture quotations are from the ESV® Bible (The Holy Bible, English Standard Version®), © 2001 by Crossway, a publishing ministry of Good News Publishers. Used by permission. All rights reserved.</p><a href="https://www.esv.org/" target="_blank" rel="noreferrer">Visit ESV.org <ExternalLink size={14} /></a></section>

      <section className="install-card"><Smartphone /><div><h2>Install on iPhone</h2><ol><li>Open this site in Safari.</li><li>Tap Share.</li><li>Choose <strong>Add to Home Screen</strong>.</li></ol></div></section>
    </div>
  )
}
