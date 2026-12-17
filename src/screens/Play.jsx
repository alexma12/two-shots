import { useCallback, useEffect, useRef, useState } from 'react'
import { Board } from '../components/Board'
import { Keyboard, letterStatus } from '../components/Keyboard'
import { Confetti } from '../components/Confetti'
import { Countdown } from '../components/Settings'
import { ReactionBar } from '../components/Reactions'
import { checkWord, withSpaces } from '../dictionary'
import { haptic } from '../haptics'

const plural = (n) => `${n} ${n === 1 ? 'guess' : 'guesses'}`
const STATUS = {
  solved: (p) => `Got it in ${p.guessCount} ✅`,
  gaveUp: () => 'Gave up 🏳️',
  locked: () => 'Locked in 🔒',
  thinking: () => 'Thinking…',
  master: () => 'Word master 👑',
  watching: () => 'Watching',
}

/** One other player's progress. In races you see their colors, not their letters. */
function PlayerCard({ p, phase }) {
  if (!p.pattern) return null
  const pending = phase === 'guess' && p.status === 'locked' ? '' : null
  return (
    <section className={`card board-card mini-card ${p.status === 'solved' ? 'solved' : ''}`}>
      <div className="board-head">
        <span className="who">
          {p.name}
          {p.targetWord && (
            <>
              {' '}
              <span className="muted">· guessing</span> <b>{p.targetWord}</b>
            </>
          )}
          {!p.connected && <em className="offline"> · offline</em>}
        </span>
        {p.status && <span className={`status ${['locked', 'solved'].includes(p.status) ? 'ok' : ''}`}>{STATUS[p.status](p)}</span>}
      </div>
      <Board pattern={p.pattern} rows={p.rows} current={pending} currentState="hidden-locked" size="xs" />
    </section>
  )
}

export function Play({ view, dispatch, onReact }) {
  const { phase, round, shot, myTarget, myGuesses } = view
  const others = view.players.filter((p) => !p.isMe)
  const guessing = !!myTarget
  const maxLetters = guessing ? myTarget.pattern.replace(/ /g, '').length : 0
  const meDone = view.meSolved || view.meGaveUp

  // ----- typing (cleared after every reveal) -----
  const [typed, setTyped] = useState('')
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
  const canType = guessing && phase === 'guess' && !view.meLocked && !meDone
  const onKey = useCallback(
    (ch) => {
      setRejectMsg(null)
      setTyped((t) => (t.length < maxLetters ? t + ch : t))
    },
    [maxLetters],
  )
  const onBack = useCallback(() => setTyped((t) => t.slice(0, -1)), [])
  const onEnter = useCallback(async () => {
    if (typed.length !== maxLetters || checking) return
    // Guesses at a dictionary word must be real words; a rejected guess costs nothing.
    if (myTarget.strict) {
      setChecking(true)
      const result = await checkWord(withSpaces(typed, myTarget.pattern))
      setChecking(false)
      if (result === 'no') {
        setRejected((n) => n + 1)
        setRejectMsg(`“${withSpaces(typed, myTarget.pattern)}” isn’t in the dictionary`)
        haptic.error()
        return
      }
    }
    setRejectMsg(null)
    haptic.lock()
    dispatch({ type: 'lockGuess', guess: typed })
  }, [typed, maxLetters, checking, myTarget, dispatch])
  const giveUp = () => {
    if (confirm('Give up on this word? You’ll score nothing this round.')) dispatch({ type: 'giveUp' })
  }

  // ----- haptics when my guesses are revealed -----
  const seenGuesses = useRef(myGuesses.length)
  useEffect(() => {
    if (myGuesses.length > seenGuesses.current) {
      if (myGuesses.at(-1)?.correct) haptic.success()
      else haptic.reveal()
    }
    seenGuesses.current = myGuesses.length
  }, [myGuesses])

  const justSolved = view.meSolved && myGuesses.length === shot
  const stillGuessing = view.players.filter((p) => p.status === 'thinking' || p.status === 'locked')
  const notReady = view.players.filter((p) => !p.ready && p.connected && !p.isMe).map((p) => p.name)

  return (
    <main className="screen play">
      {justSolved && <Confetti />}

      <div className="shot-pill">
        <span>{guessing ? `Guess #${phase === 'guess' && !meDone ? myGuesses.length + 1 : myGuesses.length}` : `Turn ${shot + 1}`}</span>
        {phase === 'guess' && view.deadlineAt && <Countdown deadlineAt={view.deadlineAt} />}
      </div>

      {guessing ? (
        <section className="card board-card">
          <div className="board-head">
            <span className={`cat ${myTarget.category ? '' : 'mystery-cat'}`}>
              {myTarget.category || '❓ Mystery category'}
            </span>
            <span className="muted small">
              {myTarget.strict && <span className="strict">📖 real words · </span>}
              {maxLetters} letters
            </span>
          </div>
          <Board
            pattern={myTarget.pattern}
            rows={myGuesses}
            current={phase === 'guess' && !meDone ? (view.meLocked ? view.myPending : typed) : null}
            currentState={view.meLocked ? 'locked' : 'typing'}
            shake={rejected}
          />
          {view.meSolved && <p className="solved-note">You got {myTarget.word} in {plural(myGuesses.length)} 🎉</p>}
          {view.meGaveUp && <p className="gaveup-note">It was {myTarget.word}</p>}
        </section>
      ) : (
        <section className="card master-card">
          <p className="eyebrow">You’re the word master 👑</p>
          <h2>{view.mySecret?.word}</h2>
          <p className="muted small">
            {view.mySecret?.category} · You score if some, but not all, of them solve it.
          </p>
        </section>
      )}

      <div className={`others ${others.length > 1 ? 'grid' : ''}`}>
        {others.map((p) => (
          <PlayerCard key={p.id} p={p} phase={phase} />
        ))}
      </div>

      <div className="dock">
        {canType && (
          <>
            {rejectMsg && <div className="toast">{rejectMsg}</div>}
            <Keyboard
              onKey={onKey}
              onBack={onBack}
              onEnter={onEnter}
              statuses={letterStatus(myGuesses)}
              canEnter={typed.length === maxLetters && !checking}
              enterLabel={checking ? '…' : 'Lock in'}
            />
            <div className="dock-row">
              <ReactionBar onReact={onReact} />
              <button className="btn link give-up" onClick={giveUp}>
                Give up
              </button>
            </div>
          </>
        )}
        {phase === 'guess' && !canType && (
          <>
            <div className="wait-banner">
              <span className="dots">
                <i />
                <i />
                <i />
              </span>
              {!guessing || meDone
                ? `Watching ${stillGuessing.length} still guessing…`
                : `Locked in. Waiting for ${stillGuessing.filter((p) => !p.isMe && p.status === 'thinking').map((p) => p.name).join(', ') || 'the reveal'}…`}
            </div>
            <ReactionBar onReact={onReact} />
          </>
        )}
        {phase === 'reveal' && (
          <div className="reveal-actions">
            <p className="verdict">Round over! 🎉</p>
            <button className="btn primary big" disabled={view.meReady} onClick={() => dispatch({ type: 'ready' })}>
              {view.meReady ? `Waiting for ${notReady.join(', ') || 'everyone'}…` : 'See results →'}
            </button>
            <ReactionBar onReact={onReact} />
          </div>
        )}
      </div>
    </main>
  )
}
