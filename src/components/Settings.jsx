import { useEffect, useState } from 'react'
import { LENGTH_OPTIONS, MAX_LETTER_OPTIONS, MODES, TIMER_OPTIONS, mysteryOn } from '../game'

const timerLabel = (s) => (s === 0 ? 'Off' : `${s / 60} min`)
const lengthLabel = (mode, n) => (mode === 'duel' ? `First to ${n}` : `${n} rounds`)

export const settingsSummary = (s) =>
  [
    MODES[s.mode].name,
    s.timer ? `⏱ ${timerLabel(s.timer)} per guess` : 'No timer',
    lengthLabel(s.mode, s.length),
    `Up to ${s.maxLetters ?? 8} letters`,
    mysteryOn(s) && '❓ Mystery category',
  ]
    .filter(Boolean)
    .join(' · ')

/** Host-only settings card. Guests see `settingsSummary` instead. */
export function SettingsCard({ settings, dispatch }) {
  const set = (patch) => dispatch({ type: 'settings', ...patch })
  return (
    <div className="card settings">
      <span className="label">Mode</span>
      <div className="modes">
        {Object.entries(MODES).map(([key, m]) => (
          <button key={key} className={`mode ${settings.mode === key ? 'on' : ''}`} onClick={() => set({ mode: key })}>
            <b>{m.name}</b>
            <small>{m.blurb}</small>
            <small className="players">
              {m.min === m.max ? `${m.min} players` : `${m.min}–${m.max} players`}
            </small>
          </button>
        ))}
      </div>

      <span className="label mt">Time per guess</span>
      <div className="segmented">
        {TIMER_OPTIONS.map((t) => (
          <button key={t} className={settings.timer === t ? 'on' : ''} onClick={() => set({ timer: t })}>
            {timerLabel(t)}
          </button>
        ))}
      </div>

      <span className="label mt">{settings.mode === 'duel' ? 'Round wins needed' : 'Game length'}</span>
      <div className="segmented">
        {LENGTH_OPTIONS.map((n) => (
          <button key={n} className={settings.length === n ? 'on' : ''} onClick={() => set({ length: n })}>
            {lengthLabel(settings.mode, n)}
          </button>
        ))}
      </div>

      <span className="label mt">Longest word</span>
      <div className="segmented">
        {MAX_LETTER_OPTIONS.map((n) => (
          <button key={n} className={settings.maxLetters === n ? 'on' : ''} onClick={() => set({ maxLetters: n })}>
            {n}
          </button>
        ))}
      </div>

      {settings.mode !== 'duel' && (
        <label className="toggle mt">
          <span>
            <b>❓ Mystery category</b>
            <small>Hidden until after your first guess</small>
          </span>
          <input type="checkbox" checked={settings.mystery} onChange={(e) => set({ mystery: e.target.checked })} />
        </label>
      )}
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
