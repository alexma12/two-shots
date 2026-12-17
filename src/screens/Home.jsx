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
        <p className="tagline">Pick a word for each other. Fewest guesses wins. 🎯</p>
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
            <li>Each of you secretly picks a <b>category</b> and a <b>word</b> for the other.</li>
            <li>You both guess at the same time. Lock in, then guesses reveal together.</li>
            <li>
              Tiles: <span className="chip hit">right spot</span> <span className="chip near">wrong spot</span>{' '}
              <span className="chip miss">not in it</span>
            </li>
            <li>Keep guessing until you both get it. <b>Fewest guesses wins the round.</b></li>
            <li>Each guess is on a timer (2 minutes by default). Run out and that guess is used up.</li>
            <li>First to win the set number of rounds (5 by default) takes the game.</li>
          </ol>
        </div>
      )}
    </main>
  )
}
