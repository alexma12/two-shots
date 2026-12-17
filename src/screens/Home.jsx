import { useState } from 'react'

export function Home({ onHost, onJoin, onResume, saved, error, initialCode }) {
  const [name, setName] = useState(() => localStorage.getItem('twoshots-name') || '')
  const [code, setCode] = useState(initialCode || '')
  const [mode, setMode] = useState(initialCode ? 'join' : null)
  const [rules, setRules] = useState(false)

  const cleanName = name.trim().slice(0, 16)
  const remember = () => localStorage.setItem('twoshots-name', cleanName)

  return (
    <main className="screen home">
      <div className="hero">
        <div className="logo">
          <span className="t hit">T</span>
          <span className="t near">W</span>
          <span className="t hit">O</span>
        </div>
        <h1>
          Two <span>Shots</span>
        </h1>
        <p className="tagline">Race your friends to the word. 2–8 players. 🎯</p>
      </div>

      {saved && (
        <button className="btn primary big resume" onClick={onResume}>
          {saved.role === 'host' ? `Resume game ${saved.code}` : `Rejoin game ${saved.code}`} ↩
        </button>
      )}

      <div className="card">
        <label className="field">
          <span>Your name</span>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Alex"
            maxLength={16}
            autoComplete="nickname"
          />
        </label>

        {mode !== 'join' ? (
          <div className="stack">
            <button
              className="btn primary big"
              disabled={!cleanName}
              onClick={() => {
                remember()
                onHost(cleanName)
              }}
            >
              Create game
            </button>
            <button className="btn ghost big" onClick={() => setMode('join')}>
              Join with a code
            </button>
          </div>
        ) : (
          <div className="stack">
            <label className="field">
              <span>Room code</span>
              <input
                className="code-input"
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4))}
                placeholder="ABCD"
                autoCapitalize="characters"
                autoCorrect="off"
                inputMode="text"
              />
            </label>
            <button
              className="btn primary big"
              disabled={!cleanName || code.length !== 4}
              onClick={() => {
                remember()
                onJoin(code, cleanName)
              }}
            >
              Join game
            </button>
            <button className="btn link" onClick={() => setMode(null)}>
              ← Back
            </button>
          </div>
        )}
        {error && <p className="error">{error}</p>}
      </div>

      <button className="btn link" onClick={() => setRules((r) => !r)}>
        {rules ? 'Hide rules' : 'How to play'}
      </button>
      {rules && (
        <div className="card rules">
          <ol>
            <li>
              <b>Speed round</b> (2–8 players): everyone races to find the same word. 1st, 2nd and 3rd to solve score
              3, 2 and 1. You see others’ colors, not their letters.
            </li>
            <li>
              <b>Word master</b> (3–8): one player picks the word and the rest race. The master scores if some, but
              not all, solve it.
            </li>
            <li>
              <b>Duel</b> (2): pick a word for each other. Fewest guesses wins.
            </li>
            <li>Everyone locks in a guess, then all guesses reveal together.</li>
            <li>
              Tiles: <span className="chip hit">right spot</span> <span className="chip near">wrong spot</span>{' '}
              <span className="chip miss">not in it</span>
            </li>
            <li>Each guess is on a timer (2 minutes by default). Run out and that guess is used up.</li>
            <li>No one to play with? Add bots 🤖 in the lobby.</li>
          </ol>
        </div>
      )}
    </main>
  )
}
