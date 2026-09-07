import { useRef, useState, type PointerEvent } from 'react'
import { Minus, Plus } from 'lucide-react'
import { angleFromDuration, clampDuration, durationFromAngle, formatDuration, MAX_DURATION_SECONDS } from '../lib/time'

interface Props {
  value: number
  onChange: (seconds: number) => void
}

export function DurationDial({ value, onChange }: Props) {
  const svgRef = useRef<SVGSVGElement>(null)
  const [editing, setEditing] = useState(false)
  const angle = angleFromDuration(value)
  const radius = 112
  const circumference = Math.PI * 2 * radius
  const progress = value / MAX_DURATION_SECONDS
  const knobX = 140 + radius * Math.sin(angle)
  const knobY = 140 - radius * Math.cos(angle)

  function updateFromPointer(event: PointerEvent<SVGSVGElement>) {
    const rect = svgRef.current?.getBoundingClientRect()
    if (!rect) return
    const x = event.clientX - (rect.left + rect.width / 2)
    const y = event.clientY - (rect.top + rect.height / 2)
    onChange(durationFromAngle(Math.atan2(x, -y)))
  }

  function setPart(part: 'minutes' | 'seconds', raw: string) {
    const number = Number(raw)
    if (!Number.isFinite(number)) return
    const minutes = Math.floor(value / 60)
    const seconds = value % 60
    onChange(clampDuration(part === 'minutes' ? number * 60 + seconds : minutes * 60 + Math.min(59, number)))
  }

  return (
    <div className="duration-control">
      <svg
        ref={svgRef}
        className="duration-dial"
        viewBox="0 0 280 280"
        role="slider"
        aria-label="Reflection duration"
        aria-valuemin={1}
        aria-valuemax={MAX_DURATION_SECONDS}
        aria-valuenow={value}
        aria-valuetext={formatDuration(value)}
        tabIndex={0}
        onKeyDown={(event) => {
          if (event.key === 'ArrowRight' || event.key === 'ArrowUp') onChange(clampDuration(value + 5))
          if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') onChange(clampDuration(value - 5))
          if (event.key === 'Home') onChange(1)
          if (event.key === 'End') onChange(MAX_DURATION_SECONDS)
        }}
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId)
          updateFromPointer(event)
        }}
        onPointerMove={(event) => {
          if (event.currentTarget.hasPointerCapture(event.pointerId)) updateFromPointer(event)
        }}
      >
        <circle className="dial-track" cx="140" cy="140" r={radius} />
        <circle
          className="dial-progress"
          cx="140"
          cy="140"
          r={radius}
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - progress)}
        />
        <circle className="dial-knob" cx={knobX} cy={knobY} r="13" />
      </svg>
      <button className="time-readout" type="button" onClick={() => setEditing((current) => !current)} aria-label="Edit exact duration">
        <strong>{formatDuration(value)}</strong>
        <span>tap for exact time</span>
      </button>
      {editing && (
        <div className="exact-time" aria-label="Exact duration">
          <label><span>Minutes</span><input type="number" min="0" max="30" value={Math.floor(value / 60)} onChange={(e) => setPart('minutes', e.target.value)} /></label>
          <span>:</span>
          <label><span>Seconds</span><input type="number" min="0" max="59" value={value % 60} onChange={(e) => setPart('seconds', e.target.value)} /></label>
        </div>
      )}
      <div className="stepper">
        <button type="button" className="icon-button" onClick={() => onChange(clampDuration(value - 5))} aria-label="Subtract five seconds"><Minus size={20} /></button>
        <span>Fine tune by 5 seconds</span>
        <button type="button" className="icon-button" onClick={() => onChange(clampDuration(value + 5))} aria-label="Add five seconds"><Plus size={20} /></button>
      </div>
    </div>
  )
}
