import { useEffect } from 'react'
import { haptic } from '../haptics'

const ROWS = ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM']
const RANK = { miss: 1, near: 2, hit: 3 }

/** Best-known status of every letter, from the player's own guesses. */
export function letterStatus(guesses) {
  const map = {}
  for (const g of guesses) {
    g.letters.split('').forEach((ch, i) => {
      const s = g.fb[i]
      if (!map[ch] || RANK[s] > RANK[map[ch]]) map[ch] = s
    })
  }
  return map
}

export function Keyboard({ onKey, onBack, onEnter, statuses = {}, disabled, enterLabel = 'Lock in', canEnter }) {
  // Physical keyboard support (laptops / tablets with keyboards).
  useEffect(() => {
    if (disabled) return
    const h = (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return
      if (e.target.tagName === 'INPUT') return
      if (e.key === 'Enter') onEnter()
      else if (e.key === 'Backspace') onBack()
      else if (/^[a-z0-9]$/i.test(e.key)) onKey(e.key.toUpperCase())
    }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [disabled, onKey, onBack, onEnter])

  const tap = (fn) => () => {
    haptic.tap()
    fn()
  }

  return (
    <div className={`keyboard ${disabled ? 'disabled' : ''}`}>
      {ROWS.map((row, r) => (
        <div className="krow" key={r}>
          {r === 2 && (
            <button className={`key wide enter ${canEnter ? 'ready' : ''}`} onClick={tap(onEnter)}>
              {enterLabel}
            </button>
          )}
          {row.split('').map((ch) => (
            <button key={ch} className={`key ${statuses[ch] || ''}`} onClick={tap(() => onKey(ch))}>
              {ch}
            </button>
          ))}
          {r === 2 && (
            <button className="key wide" onClick={tap(onBack)} aria-label="Delete">
              ⌫
            </button>
          )}
        </div>
      ))}
    </div>
  )
}
