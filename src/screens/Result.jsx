import { Confetti } from '../components/Confetti'

function Outcome({ label, res, word, isWinner }) {
  return (
    <div className={`outcome ${isWinner ? 'good' : ''}`}>
      <div className="outcome-top">
        <span className="who">{label}</span>
        <span className="delta">{res.solved ? res.attempts : '—'}</span>
      </div>
      <p className="answer">
        Word was <b>{word}</b>
      </p>
      <p className="how">
        {res.solved ? `Solved in ${res.attempts} ${res.attempts === 1 ? 'guess' : 'guesses'}` : 'Gave up 🏳️'}
      </p>
      {isWinner && <div className="stamp">WINNER!</div>}
    </div>
  )
}

export function Result({ view, dispatch }) {
  const { roundResult: rr, me, opp, myTarget, oppTarget } = view
  return (
    <main className="screen result">
      {rr.winner === 'me' && <Confetti count={60} />}
      <h2 className="title">
        Round {view.round} · {rr.winner === 'me' ? 'You win!' : rr.winner === 'opp' ? `${opp.name} wins` : 'Tie!'}
      </h2>
      <Outcome label="You" res={rr.me} word={myTarget.word} isWinner={rr.winner === 'me'} />
      <Outcome label={opp.name} res={rr.opp} word={oppTarget.word} isWinner={rr.winner === 'opp'} />

      <div className="card totals">
        <div>
          <span className="muted small">You</span>
          <b>{me.score}</b>
        </div>
        <span className="muted">first to {view.targetScore}</span>
        <div>
          <span className="muted small">{opp.name}</span>
          <b>{opp.score}</b>
        </div>
      </div>

      <button className="btn primary big sticky-bottom" disabled={view.meReady} onClick={() => dispatch({ type: 'ready' })}>
        {view.meReady ? `Waiting for ${opp.name}…` : 'Next round →'}
      </button>
      {view.oppReady && !view.meReady && <p className="muted small center-text">{opp.name} is ready</p>}
    </main>
  )
}

export function Over({ view, dispatch }) {
  const won = view.me.score > view.opp.score
  return (
    <main className="screen center over">
      {won && <Confetti count={120} />}
      <div className="big-emoji pop">{won ? '🏆' : '🥈'}</div>
      <h1>{won ? 'You win!' : `${view.opp.name} wins!`}</h1>
      <p className="muted">{won ? 'Champion of words.' : 'So close. Rematch?'}</p>
      <div className="card totals">
        <div>
          <span className="muted small">You</span>
          <b>{view.me.score}</b>
        </div>
        <span className="muted">final</span>
        <div>
          <span className="muted small">{view.opp.name}</span>
          <b>{view.opp.score}</b>
        </div>
      </div>
      <button className="btn primary big" disabled={view.meReady} onClick={() => dispatch({ type: 'ready' })}>
        {view.meReady ? `Waiting for ${view.opp.name}…` : 'Rematch 🔁'}
      </button>
    </main>
  )
}
