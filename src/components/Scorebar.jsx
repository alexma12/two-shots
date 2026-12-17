/** Top bar: leave button, round, and everyone's score as chips (you first). */
export function Scorebar({ view, onLeave }) {
  const { round, settings, players } = view
  const roundLabel = settings.mode === 'duel' ? `Round ${round} · first to ${settings.length}` : `Round ${round} of ${settings.length}`
  const sorted = [...players].sort((a, b) => (b.isMe ? 1 : 0) - (a.isMe ? 1 : 0) || b.score - a.score)
  return (
    <header className="scorebar">
      <button className="icon-btn" onClick={onLeave} aria-label="Leave game">
        ✕
      </button>
      <div className="scorebar-main">
        <div className="round-label">
          {view.modeName} · {roundLabel}
        </div>
        <div className="score-chips">
          {sorted.map((p) => (
            <span key={p.id} className={`score-chip ${p.isMe ? 'me' : ''} ${p.connected ? '' : 'offline'}`}>
              {p.isMe ? 'You' : p.name} <b>{p.score}</b>
            </span>
          ))}
        </div>
      </div>
    </header>
  )
}
