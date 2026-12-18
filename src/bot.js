// A simple bot that plays inside the host's phone (handy for testing solo).
// It only uses what a real player would know: the pattern, the category and
// the colors from its own earlier guesses.
import { ALL_WORDS, WORD_LISTS, pickWord } from './words.js'
import { internals, lettersOf, patternOf, scoreGuess } from './game.js'

const GIVE_UP_AFTER = 8
const LETTERS = 'ABCDEFGHIJKLMNOPRSTUW'

/** How long the bot "thinks" before acting, in ms. */
export function botDelay(state, kind) {
  if (kind === 'setup') return 1500 + Math.random() * 2500
  const timer = state.settings?.timer || 0
  const max = timer ? Math.min(20000, timer * 1000 * 0.6) : 20000
  return 3000 + Math.random() * (max - 3000)
}

/** The bot's word when it has to pick one (duel / word master). */
export function botSetWord(state) {
  const { word, category } = pickWord([], null, state?.settings?.maxLetters || 8)
  return { type: 'setSecret', word, category, strict: true }
}

/** The bot's next guess (or giving up when it's stuck). */
export function botGuess(state, id) {
  const all = state.guesses[id] || []
  if (all.length >= GIVE_UP_AFTER) return { type: 'giveUp' }
  const target = internals.targetOf(state, id)
  const pattern = patternOf(target.word)
  const clues = all.filter((g) => !g.timedOut)
  const tried = new Set(clues.map((g) => g.letters))
  const fits = (w) =>
    patternOf(w) === pattern &&
    !tried.has(lettersOf(w)) &&
    clues.every((g) => scoreGuess(g.letters, lettersOf(w)).join() === g.fb.join())

  // Prefer words from the right category, then any word it knows.
  const pool = (WORD_LISTS[target.category] || []).filter(fits)
  const candidates = pool.length ? pool : ALL_WORDS.filter(fits)
  if (candidates.length) {
    return { type: 'lockGuess', guess: candidates[Math.floor(Math.random() * candidates.length)] }
  }

  // Doesn't know a word that fits: keep the green letters, guess the rest.
  const n = lettersOf(pattern).length
  const missed = new Set()
  const greens = Array(n).fill(null)
  for (const g of clues) {
    g.fb.forEach((r, i) => {
      if (r === 'hit') greens[i] = g.letters[i]
      if (r === 'miss') missed.add(g.letters[i])
    })
  }
  const pool2 = LETTERS.split('').filter((c) => !missed.has(c))
  const guess = greens.map((c) => c || pool2[Math.floor(Math.random() * pool2.length)] || 'E').join('')
  return { type: 'lockGuess', guess }
}

/** What each bot should do right now: [{ id, kind, key }] (key de-duplicates scheduling). */
export function botTodos(state) {
  const todo = []
  for (const id of state.order) {
    const p = state.players[id]
    if (!p?.bot) continue
    if (state.phase === 'setup' && internals.neededSetters(state).includes(id) && !state.secrets[id]) {
      todo.push({ id, kind: 'setup', key: `${state.round}-setup-${id}` })
    }
    if (
      state.phase === 'guess' &&
      id in state.targets &&
      !internals.done(state, id) &&
      state.pending[id] == null
    ) {
      todo.push({ id, kind: 'guess', key: `${state.round}-${state.shot}-${id}` })
    }
  }
  return todo
}
