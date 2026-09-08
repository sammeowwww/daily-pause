import { BellOff } from 'lucide-react'
import { clampPrayerLead, MAX_PRAYER_LEAD_SECONDS } from '../lib/time'

interface Props {
  value: number | null
  onChange: (value: number | null) => void
  compact?: boolean
}

export function PrayerTimingControl({ value, onChange, compact = false }: Props) {
  const seconds = value ?? 2 * 60
  const minutes = Math.floor(seconds / 60)
  const remainder = seconds % 60

  function setPart(nextMinutes: number, nextSeconds: number) {
    onChange(clampPrayerLead(nextMinutes * 60 + nextSeconds))
  }

  return (
    <div className={compact ? 'prayer-timing compact' : 'prayer-timing'}>
      <div className="prayer-toggle" role="group" aria-label="Prayer phase">
        <button className={value !== null ? 'selected' : ''} onClick={() => onChange(value ?? 2 * 60)} type="button">Prayer on</button>
        <button className={value === null ? 'selected' : ''} onClick={() => onChange(null)} type="button"><BellOff size={15} /> Off</button>
      </div>
      {value !== null && (
        <div className="prayer-time-fields" aria-label="Time remaining when prayer begins">
          <label><span>Minutes</span><input type="number" inputMode="numeric" min="0" max="29" value={minutes} onChange={(event) => setPart(Number(event.target.value), remainder)} /></label>
          <span aria-hidden="true">:</span>
          <label><span>Seconds</span><input type="number" inputMode="numeric" min="0" max="59" value={String(remainder).padStart(2, '0')} onChange={(event) => setPart(minutes, Math.min(59, Math.max(0, Number(event.target.value))))} /></label>
          <small>remaining</small>
        </div>
      )}
      <span className="visually-hidden">Maximum prayer lead time is {MAX_PRAYER_LEAD_SECONDS} seconds.</span>
    </div>
  )
}
