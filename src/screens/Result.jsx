import { useEffect } from 'react'
import { Confetti } from '../components/Confetti'
import { ReactionBar } from '../components/Reactions'
import { haptic } from '../haptics'

const MEDALS = ['🥇', '🥈', '🥉']

function Standings({ players }) {
  const sorted = [...players].sort((a, b) => b.score - a.score)
  return (
    <div className="card standings">
      {sorted.map((p, i) => (
        <div key={p.id} className={`standing ${p.isMe ? 'me' : ''}`}>
          <span className="place">{MEDALS[i] || `${i + 1}.`}</span>
          <span className="pname">
            {p.name}
            {p.isMe && <em> (you)</em>}
          </span>
          <b>{p.score}</b>
        </div>
      ))}
    </div>
  )
}

function waitingText(view) {
  const names = view.players.filter((p) => !p.ready && p.connected && !p.isMe).map((p) => p.name)
  return `Waiting for ${names.join(', ') || 'everyone'}…`
}

export function Result({ view, dispatch, onReact }) {
  const rr = view.roundResult
  const iWon = rr.winners.includes(view.myId)
  const duel = view.settings.mode === 'duel'
  const words = [...new Set(rr.ranking.map((r) => r.word))]

  useEffect(() => {
    if (iWon) haptic.success()
  }, [iWon])

  return (
    <main className="screen result">
      {iWon && <Confetti count={60} />}
      <h2 className="title">Round {view.round}</h2>
      {!duel && (
        <p className="answer-line">
          The word was <b>{words.join(' / ')}</b>
        </p>
      )}

      <div className="ranking">
        {rr.ranking.map((r, i) => (
          <div key={r.id} className={`outcome ${r.points > 0 ? 'good' : ''}`}>
            <div className="outcome-top">
              <span className="who">
                {r.solved && !duel ? `${MEDALS[i] || ''} ` : ''}
                {r.isMe ? 'You' : r.name}
              </span>
              <span className="delta">{r.points ? `+${r.points}` : '+0'}</span>
            </div>
            {duel && (
              <p className="answer">
                Word was <b>{r.word}</b>
              </p>
            )}
            <p className="how">
              {r.solved ? `Solved in ${r.attempts} ${r.attempts === 1 ? 'guess' : 'guesses'}` : r.gaveUp ? 'Gave up 🏳️' : 'Didn’t solve it'}
            </p>
          </div>
        ))}
        {rr.master && (
          <div className={`outcome ${rr.masterPoints ? 'good' : ''}`}>
            <div className="outcome-top">
              <span className="who">👑 {rr.master === view.myId ? 'You' : rr.masterName}</span>
              <span className="delta">+{rr.masterPoints}</span>
            </div>
            <p className="how">
              {rr.masterPoints ? 'Hard but fair: some solved it, some didn’t' : 'Word master scores only if some, but not all, solve it'}
            </p>
          </div>
        )}
      </div>

      <Standings players={view.players} />

      <button className="btn primary big sticky-bottom" disabled={view.meReady} onClick={() => dispatch({ type: 'ready' })}>
        {view.meReady ? waitingText(view) : 'Next round →'}
      </button>
      <ReactionBar onReact={onReact} />
    </main>
  )
}

export function Over({ view, dispatch, onReact }) {
  const sorted = [...view.players].sort((a, b) => b.score - a.score)
  const top = sorted[0]?.score
  const winners = sorted.filter((p) => p.score === top)
  const won = winners.some((p) => p.isMe)

  useEffect(() => {
    if (won) haptic.success()
  }, [won])

  return (
    <main className="screen center over">
      {won && <Confetti count={120} />}
      <div className="big-emoji pop">{won ? '🏆' : '🎉'}</div>
      <h1>{won ? (winners.length > 1 ? 'Tie for the win!' : 'You win!') : `${winners.map((p) => p.name).join(' & ')} wins!`}</h1>
      <Standings players={view.players} />
      <button className="btn primary big" disabled={view.meReady} onClick={() => dispatch({ type: 'ready' })}>
        {view.meReady ? waitingText(view) : 'Back to lobby 🔁'}
      </button>
      <ReactionBar onReact={onReact} />
    </main>
  )
}
