export function Scorebar({ view, onLeave }) {
  const { me, opp, round, targetScore } = view
  return (
    <header className="scorebar">
      <button className="icon-btn" onClick={onLeave} aria-label="Leave game">
        ✕
      </button>
      <div className="score me">
        <span className="name">{me.name}</span>
        <span className="pts">{me.score}</span>
        <span className="bar">
          <i style={{ width: `${Math.min(100, (me.score / targetScore) * 100)}%` }} />
        </span>
      </div>
      <div className="round">
        <small>Round</small>
        {round}
      </div>
      <div className="score opp">
        <span className="name">
          {opp.name}
          {!opp.connected && <em className="offline"> · offline</em>}
        </span>
        <span className="pts">{opp.score}</span>
        <span className="bar">
          <i style={{ width: `${Math.min(100, (opp.score / targetScore) * 100)}%` }} />
        </span>
      </div>
    </header>
  )
}
