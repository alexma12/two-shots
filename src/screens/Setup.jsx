import { useState } from 'react'
import { WordPreview } from '../components/Board'
import { MAX_LETTERS, lettersOf, normalizeWord } from '../game'

const CATEGORIES = ['🍕 Food', '🐾 Animals', '🎬 Movies', '🌍 Places', '⭐ Celebs', '🏠 Our place', '💞 Us', '🎲 Anything']

export function Setup({ view, dispatch }) {
  const [category, setCategory] = useState('')
  const [word, setWord] = useState('')
  const clean = normalizeWord(word)
  const n = lettersOf(clean).length
  const valid = n >= 2 && n <= MAX_LETTERS && category.trim()

  if (view.meSetSecret) {
    return (
      <main className="screen center">
        <div className="card waiting-card">
          <div className="big-emoji bob">🤫</div>
          <h2>Word locked in</h2>
          <p className="muted">
            {view.oppSetSecret ? 'Starting…' : `Waiting for ${view.opp.name} to pick yours`}
          </p>
          <span className="dots">
            <i />
            <i />
            <i />
          </span>
        </div>
      </main>
    )
  }

  return (
    <main className="screen setup">
      <h2 className="title">
        Pick a word for <span className="accent">{view.opp.name}</span>
      </h2>
      <p className="muted small">
        You both guess until you get it. Fewest guesses wins the round.
        {view.oppSetSecret && <> · <b>{view.opp.name} is ready</b> ✅</>}
      </p>

      <div className="card">
        <span className="label">Category</span>
        <div className="chips">
          {CATEGORIES.map((c) => (
            <button key={c} className={`chip-btn ${category === c ? 'on' : ''}`} onClick={() => setCategory(c)}>
              {c}
            </button>
          ))}
        </div>
        <input
          className="mt"
          value={category}
          onChange={(e) => setCategory(e.target.value.slice(0, 24))}
          placeholder="…or type your own"
        />
      </div>

      <div className="card">
        <label className="field">
          <span>Secret word</span>
          <input
            type="text"
            value={word}
            onChange={(e) => setWord(e.target.value.slice(0, 24))}
            placeholder="e.g. ramen, ice cream"
            autoCapitalize="characters"
            autoCorrect="off"
            autoComplete="off"
            spellCheck={false}
          />
        </label>
        <WordPreview word={clean} />
        <p className="muted small">
          {n > MAX_LETTERS ? `Max ${MAX_LETTERS} letters` : `${n} letters · spaces show as gaps`}
        </p>
      </div>

      <button
        className="btn primary big sticky-bottom"
        disabled={!valid}
        onClick={() => dispatch({ type: 'setSecret', category: category.trim(), word: clean })}
      >
        Lock in word 🔒
      </button>
    </main>
  )
}
