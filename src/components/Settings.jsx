import { useEffect, useState } from 'react'
import { TARGET_OPTIONS, TIMER_OPTIONS } from '../game'

const timerLabel = (s) => (s === 0 ? 'Off' : `${s / 60} min`)

export const settingsSummary = (s) =>
  `${s.timer ? `⏱ ${timerLabel(s.timer)} per guess` : '⏱ No timer'} · first to ${s.target}`

/** Host-only settings card. Guests see `settingsSummary` instead. */
export function SettingsCard({ settings, dispatch }) {
  return (
    <div className="card settings">
      <span className="label">Time per guess</span>
      <div className="segmented">
        {TIMER_OPTIONS.map((t) => (
          <button
            key={t}
            className={settings.timer === t ? 'on' : ''}
            onClick={() => dispatch({ type: 'settings', timer: t })}
          >
            {timerLabel(t)}
          </button>
        ))}
      </div>
      <span className="label mt">Rounds to win</span>
      <div className="segmented">
        {TARGET_OPTIONS.map((n) => (
          <button
            key={n}
            className={settings.target === n ? 'on' : ''}
            onClick={() => dispatch({ type: 'settings', target: n })}
          >
            First to {n}
          </button>
        ))}
      </div>
    </div>
  )
}

/** Live countdown to `deadlineAt` (this phone's clock). */
export function Countdown({ deadlineAt }) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 250)
    return () => clearInterval(t)
  }, [deadlineAt])
  const left = Math.max(0, Math.ceil((deadlineAt - now) / 1000))
  const mm = Math.floor(left / 60)
  const ss = String(left % 60).padStart(2, '0')
  const cls = left <= 10 ? 'urgent' : left <= 30 ? 'warn' : ''
  return (
    <span className={`countdown-chip ${cls}`}>
      ⏱ {mm}:{ss}
    </span>
  )
}
