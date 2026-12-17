import { useCallback, useState } from 'react'
import { Board } from '../components/Board'
import { Keyboard, letterStatus } from '../components/Keyboard'
import { Confetti } from '../components/Confetti'
import { checkWord, withSpaces } from '../dictionary'
import { Countdown } from '../components/Settings'

const plural = (n) => `${n} ${n === 1 ? 'guess' : 'guesses'}`

/**
 * Guessing until both players solve. Each guess locks in, and both
 * players' guesses reveal at the same moment. Once one player has solved,
 * the other keeps going and each of their guesses reveals right away.
 */
export function Play({ view, dispatch }) {
  const { phase, round, shot, myTarget, oppTarget, myGuesses, oppGuesses, opp } = view
  const maxLetters = myTarget.pattern.replace(/ /g, '').length
  const meDone = view.meSolved || view.meGaveUp
  const oppDone = view.oppSolved || view.oppGaveUp

  // ----- typing (cleared after every reveal) -----
  const [typed, setTyped] = useState('')
  // Dictionary check state: guesses at a dictionary word must be real words.
  const [checking, setChecking] = useState(false)
  const [rejected, setRejected] = useState(0) // bumps to replay the shake
  const [rejectMsg, setRejectMsg] = useState(null)
  const [typedFor, setTypedFor] = useState(`${round}-${shot}`)
  if (typedFor !== `${round}-${shot}`) {
    setTypedFor(`${round}-${shot}`)
    setTyped('')
    setRejected(0)
    setRejectMsg(null)
  }
  const canType = phase === 'guess' && !view.meLocked && !meDone
  const onKey = useCallback((ch) => setTyped((t) => (t.length < maxLetters ? t + ch : t)), [maxLetters])
  const onBack = useCallback(() => setTyped((t) => t.slice(0, -1)), [])
  const onEnter = useCallback(async () => {
    if (typed.length !== maxLetters || checking) return
    if (myTarget.strict) {
      setChecking(true)
      const result = await checkWord(withSpaces(typed, myTarget.pattern))
      setChecking(false)
      if (result === 'no') {
        setRejected((n) => n + 1)
        setRejectMsg(`“${withSpaces(typed, myTarget.pattern)}” isn’t in the dictionary`)
        navigator.vibrate?.([40, 30, 40])
        return
      }
    }
    setRejectMsg(null)
    dispatch({ type: 'lockGuess', guess: typed })
  }, [typed, maxLetters, checking, myTarget.strict, myTarget.pattern, dispatch])
  const onKeyTyped = useCallback(
    (ch) => {
      setRejectMsg(null)
      onKey(ch)
    },
    [onKey],
  )
  const giveUp = () => {
    if (confirm('Give up on this word? You’ll lose the round unless they give up too.')) dispatch({ type: 'giveUp' })
  }

  const myCurrent = phase === 'guess' && !meDone ? (view.meLocked ? view.myPending : typed) : null
  const oppCurrent = phase === 'guess' && !oppDone && view.oppLocked ? '' : null

  const oppStatus = view.oppSolved
    ? `Got it in ${oppGuesses.length} ✅`
    : view.oppGaveUp
      ? 'Gave up 🏳️'
      : view.oppLocked
        ? 'Locked in 🔒'
        : 'Thinking…'

  const justSolved = view.meSolved && myGuesses.length === shot

  return (
    <main className="screen play">
      {justSolved && <Confetti />}

      <div className="shot-pill">
        <span>Guess #{phase === 'guess' && !meDone ? myGuesses.length + 1 : myGuesses.length}</span>
        {phase === 'guess' && view.deadlineAt && <Countdown deadlineAt={view.deadlineAt} />}
      </div>

      <section className="card board-card">
        <div className="board-head">
          <span className="cat">{myTarget.category}</span>
          <span className="muted small">
            {myTarget.strict && <span className="strict">📖 real words · </span>}
            {maxLetters} letters
          </span>
        </div>
        <Board
          pattern={myTarget.pattern}
          rows={myGuesses}
          current={myCurrent}
          currentState={view.meLocked ? 'locked' : 'typing'}
          shake={rejected}
        />
        {view.meSolved && <p className="solved-note">You got {myTarget.word} in {plural(myGuesses.length)} 🎉</p>}
        {view.meGaveUp && <p className="gaveup-note">It was {myTarget.word}</p>}
      </section>

      <section className="card board-card opp-card">
        <div className="board-head">
          <span className="who">
            {opp.name} <span className="muted">is guessing</span> <b>{oppTarget.word}</b>
          </span>
          <span className={`status ${view.oppLocked || view.oppSolved ? 'ok' : ''}`}>{oppStatus}</span>
        </div>
        <Board pattern={oppTarget.pattern} rows={oppGuesses} current={oppCurrent} currentState="hidden-locked" size="sm" />
      </section>

      <div className="dock">
        {canType && (
          <>
            {rejectMsg && <div className="toast">{rejectMsg}</div>}
            <Keyboard
              onKey={onKeyTyped}
              onBack={onBack}
              onEnter={onEnter}
              statuses={letterStatus(myGuesses)}
              canEnter={typed.length === maxLetters && !checking}
              enterLabel={checking ? '…' : 'Lock in'}
            />
            <button className="btn link give-up" onClick={giveUp}>
              Give up
            </button>
          </>
        )}
        {phase === 'guess' && !canType && (
          <div className="wait-banner">
            <span className="dots">
              <i />
              <i />
              <i />
            </span>
            {meDone ? `Watching ${opp.name} guess…` : `Locked in. Waiting for ${opp.name}…`}
          </div>
        )}
        {phase === 'reveal' && (
          <div className="reveal-actions">
            <p className="verdict">Both done! 🎉</p>
            <button className="btn primary big" disabled={view.meReady} onClick={() => dispatch({ type: 'ready' })}>
              {view.meReady ? `Waiting for ${opp.name}…` : 'See who won →'}
            </button>
          </div>
        )}
      </div>
    </main>
  )
}
