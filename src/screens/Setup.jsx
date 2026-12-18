import { useState } from 'react'
import { WordPreview } from '../components/Board'
import { MAX_LETTERS, lettersOf, normalizeWord } from '../game'
import { checkWord } from '../dictionary'
import { settingsSummary } from '../components/Settings'
import { ReactionBar } from '../components/Reactions'

const CATEGORIES = ['🍕 Food', '🐾 Animals', '🎬 Movies', '🌍 Places', '⭐ Celebs', '🏠 Our place', '💞 Us', '🎲 Anything']

export function Setup({ view, dispatch, onReact }) {
  const [category, setCategory] = useState('')
  const [word, setWord] = useState('')
  const clean = normalizeWord(word)
  const n = lettersOf(clean).length
  const maxLetters = Math.min(MAX_LETTERS, view.settings.maxLetters || MAX_LETTERS)
  const valid = n >= 2 && n <= maxLetters && category.trim()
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

  // Not picking a word right now: either already locked in, or someone else is picking.
  if (!view.mustSetWord) {
    const waiting = view.waitingOn.join(' & ')
    const isMasterRound = view.settings.mode === 'master'
    return (
      <main className="screen center">
        <div className="card waiting-card">
          <div className="big-emoji bob">{view.mySecret ? '🤫' : '🧐'}</div>
          <h2>{view.mySecret ? 'Word locked in' : isMasterRound ? `${view.master?.name} is the word master` : 'Get ready'}</h2>
          <p className="muted">{waiting ? `Waiting for ${waiting} to pick a word…` : 'Starting…'}</p>
          <span className="dots">
            <i />
            <i />
            <i />
          </span>
        </div>
        <ReactionBar onReact={onReact} />
      </main>
    )
  }

  return (
    <main className="screen setup">
      <h2 className="title">
        {view.settings.mode === 'master' ? (
          <>
            👑 You’re the <span className="accent">word master</span>
          </>
        ) : (
          <>
            Pick a word for <span className="accent">{view.setFor}</span>
          </>
        )}
      </h2>
      <p className="muted small">
        {view.settings.mode === 'master'
          ? 'Everyone else races to solve it. You score if some, but not all, of them get it.'
          : 'You both guess until you get it. Fewest guesses wins the round.'}
        <br />
        <b>{settingsSummary(view.settings)}</b>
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
          {n > maxLetters
            ? `Too long: max ${maxLetters} letters`
            : `${n}/${maxLetters} letters · spaces show as gaps`}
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
