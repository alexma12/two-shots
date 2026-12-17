import { useState } from 'react'
import { WordPreview } from '../components/Board'
import { MAX_LETTERS, lettersOf, normalizeWord } from '../game'
import { checkWord } from '../dictionary'
import { SettingsCard, settingsSummary } from '../components/Settings'

const CATEGORIES = ['🍕 Food', '🐾 Animals', '🎬 Movies', '🌍 Places', '⭐ Celebs', '🏠 Our place', '💞 Us', '🎲 Anything']

export function Setup({ view, dispatch, isHost }) {
  const [category, setCategory] = useState('')
  const [word, setWord] = useState('')
  const clean = normalizeWord(word)
  const n = lettersOf(clean).length
  const valid = n >= 2 && n <= MAX_LETTERS && category.trim()
  const [checking, setChecking] = useState(false)
  const [notFound, setNotFound] = useState(null) // the word the dictionary didn't know

  const submit = (strict) => dispatch({ type: 'setSecret', category: category.trim(), word: clean, strict })
  const lockIn = async () => {
    setChecking(true)
    const result = await checkWord(clean)
    setChecking(false)
    if (result === 'no') setNotFound(clean)
    else submit(result === 'yes') // 'unknown' (API down): allow, but don't police guesses
  }
  const showWarning = notFound && notFound === clean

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
        <br />
        <b>{settingsSummary(view.settings)}</b>
        {view.oppSetSecret && <> · <b>{view.opp.name} is ready</b> ✅</>}
      </p>

      {isHost && view.round === 1 && (
        <details className="settings-details">
          <summary>Game settings</summary>
          <SettingsCard settings={view.settings} dispatch={dispatch} />
        </details>
      )}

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

      {showWarning ? (
        <div className="card warn-card sticky-bottom">
          <p>
            <b>“{clean}”</b> isn’t in the dictionary. Names and phrases are fine, just check the spelling.
          </p>
          <p className="muted small">Since it’s not a dictionary word, any guess will be allowed.</p>
          <div className="warn-actions">
            <button className="btn ghost" onClick={() => setNotFound(null)}>
              Edit
            </button>
            <button className="btn primary" onClick={() => submit(false)}>
              Use anyway
            </button>
          </div>
        </div>
      ) : (
        <button className="btn primary big sticky-bottom" disabled={!valid || checking} onClick={lockIn}>
          {checking ? 'Checking dictionary…' : 'Lock in word 🔒'}
        </button>
      )}
    </main>
  )
}
