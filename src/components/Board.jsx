import { useRef } from 'react'

// A board of `shots` rows laid out to match the secret word's pattern
// (spaces become small gaps). Rows can be revealed with a flip animation.

function Row({ pattern, letters = '', fb, state, animate, hidden }) {
  let li = 0
  const cells = pattern.split('').map((ch, i) => {
    if (ch === ' ') return <span key={i} className="gap" />
    const idx = li++
    const letter = hidden ? '' : letters[idx] || ''
    const result = fb?.[idx]
    const cls = ['tile']
    if (result) cls.push(result)
    else if (letter) cls.push('filled')
    if (state === 'locked') cls.push('locked')
    if (hidden) cls.push('mystery')
    if (animate && result) cls.push('flip')
    return (
      <span key={i} className={cls.join(' ')} style={animate ? { animationDelay: `${idx * 110}ms` } : undefined}>
        {hidden ? '?' : letter}
      </span>
    )
  })
  return <div className={`row ${state || ''}`}>{cells}</div>
}

/**
 * rows: revealed guesses [{letters, fb}] — rows that appear after mount flip in.
 * current: letters being typed (or locked) for the next row, or null
 * currentState: 'typing' | 'locked' | 'hidden-locked'
 * minRows: empty rows to show so a fresh board doesn't look bare
 * shake: bump this number to shake the current row (rejected guess)
 */
export function Board({ pattern, rows, current, currentState = 'typing', minRows = 1, size = 'lg', shake = 0 }) {
  const seen = useRef(rows.length)
  const letterCount = pattern.replace(/ /g, '').length
  const spaces = pattern.length - letterCount
  const cols = letterCount + spaces * 0.35
  const filled = rows.length + (current != null ? 1 : 0)
  const empties = Math.max(0, minRows - filled)
  return (
    <div className={`board ${size}`} style={{ '--cols': cols }}>
      {rows.map((r, i) => (
        r.timedOut ? (
          <div key={`r${i}`} className="timedout-wrap">
            <Row pattern={pattern} />
            <span className="timedout-label">⏱ Time’s up</span>
          </div>
        ) : (
          <Row key={`r${i}`} pattern={pattern} letters={r.letters} fb={r.fb} animate={i >= seen.current} />
        )
      ))}
      {current != null && (
        <Row
          key={`c${rows.length}-${shake}`}
          pattern={pattern}
          letters={current}
          state={currentState === 'typing' ? `active${shake ? ' shake' : ''}` : 'locked'}
          hidden={currentState === 'hidden-locked'}
        />
      )}
      {Array.from({ length: empties }, (_, i) => (
        <Row key={`e${i}`} pattern={pattern} />
      ))}
    </div>
  )
}

/** Small preview of a word as tiles (used when setting a word). */
export function WordPreview({ word }) {
  if (!word) return <div className="preview empty">Your tiles will show here</div>
  return (
    <div className="board sm preview" style={{ '--cols': word.replace(/ /g, '').length + (word.split(' ').length - 1) * 0.35 }}>
      <Row pattern={word.replace(/[^ ]/g, '_')} letters={word.replace(/ /g, '')} />
    </div>
  )
}
