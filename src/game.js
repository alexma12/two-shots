// Pure game logic for Two Shots. The host's phone owns the state and runs
// `apply`; each player only ever receives `viewFor(state, who)`, so secret
// words never reach the phone that is guessing them.

// Host-chosen settings. timer = seconds per guess (0 = no timer); target = round wins to take the game.
export const DEFAULT_SETTINGS = { timer: 120, target: 5 }
export const TIMER_OPTIONS = [0, 60, 120, 180, 300]
export const TARGET_OPTIONS = [3, 5, 7]
const TIMEOUT = '__timeout__' // pending marker for a guess that ran out of time
const settingsOf = (state) => ({ ...DEFAULT_SETTINGS, ...state.settings })
export const MAX_LETTERS = 16

export const opp = (who) => (who === 'host' ? 'guest' : 'host')

/** Uppercase, keep A-Z / 0-9 / single spaces. */
export function normalizeWord(s) {
  return (s || '')
    .toUpperCase()
    .replace(/[^A-Z0-9 ]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

export const lettersOf = (word) => word.replace(/ /g, '')

/** "ICE CREAM" -> "___ _____" (spaces kept so the board can show gaps). */
export const patternOf = (word) => word.replace(/[^ ]/g, '_')

/**
 * Wordle-style feedback on letters only (spaces ignored).
 * Returns an array of 'hit' | 'near' | 'miss', one per letter.
 */
export function scoreGuess(guessLetters, answerLetters) {
  const g = guessLetters.split('')
  const a = answerLetters.split('')
  const res = g.map(() => 'miss')
  const left = {}
  a.forEach((ch, i) => {
    if (g[i] === ch) res[i] = 'hit'
    else left[ch] = (left[ch] || 0) + 1
  })
  g.forEach((ch, i) => {
    if (res[i] !== 'hit' && left[ch] > 0) {
      res[i] = 'near'
      left[ch] -= 1
    }
  })
  return res
}

const emptyRound = () => ({
  phase: 'setup',
  shot: 0, // how many guess rounds have been revealed so far
  secrets: { host: null, guest: null }, // secrets[X] = word X chose for the other player
  guesses: { host: [], guest: [] }, // guesses[X] = revealed guesses X made
  pending: { host: null, guest: null }, // locked-in guess for the current shot
  gaveUp: { host: false, guest: false },
  ready: { host: false, guest: false },
  roundResult: null,
  deadline: null, // host-clock ms when the current guess must be locked in
})

/** Deadline for a new guess turn, or null when the timer is off. */
const newDeadline = (state) => {
  const t = settingsOf(state).timer
  return t ? Date.now() + t * 1000 : null
}

export function initialState(hostName, settings = DEFAULT_SETTINGS) {
  return {
    ...emptyRound(),
    phase: 'lobby',
    round: 1,
    settings: { ...DEFAULT_SETTINGS, ...settings },
    players: {
      host: { name: hostName || 'Host', score: 0, connected: true },
      guest: { name: 'Guest', score: 0, connected: false },
    },
  }
}

const solved = (state, who) => state.guesses[who].some((g) => g.correct)
const done = (state, who) => solved(state, who) || state.gaveUp[who]
const BOTH = ['host', 'guest']

/** Reveal everyone's locked guesses at once when nobody still playing is undecided. */
function maybeReveal(state) {
  const waiting = BOTH.some((p) => !done(state, p) && state.pending[p] == null)
  if (waiting) return state
  const guesses = { ...state.guesses }
  let revealedAny = false
  for (const who of BOTH) {
    const pend = state.pending[who]
    if (pend == null) continue
    revealedAny = true
    if (pend === TIMEOUT) {
      // Ran out of time: the guess is used up and gives no clues.
      guesses[who] = [...guesses[who], { letters: '', fb: [], correct: false, timedOut: true }]
      continue
    }
    const answer = lettersOf(state.secrets[opp(who)].word)
    guesses[who] = [...guesses[who], { letters: pend, fb: scoreGuess(pend, answer), correct: pend === answer }]
  }
  const next = {
    ...state,
    guesses,
    pending: { host: null, guest: null },
    shot: state.shot + (revealedAny ? 1 : 0),
  }
  // Round ends once both players have solved (or given up).
  if (BOTH.every((p) => done(next, p))) {
    return { ...next, phase: 'reveal', deadline: null, ready: { host: false, guest: false } }
  }
  return { ...next, deadline: newDeadline(next) }
}

function scoreRound(state) {
  const attempts = (who) => (solved(state, who) ? state.guesses[who].length : Infinity)
  const h = attempts('host')
  const g = attempts('guest')
  const winner = h === g ? null : h < g ? 'host' : 'guest'
  const players = { host: { ...state.players.host }, guest: { ...state.players.guest } }
  if (winner) players[winner].score += 1
  const info = (who) => ({ solved: solved(state, who), attempts: state.guesses[who].length, gaveUp: state.gaveUp[who] })
  return {
    ...state,
    players,
    roundResult: { host: info('host'), guest: info('guest'), winner },
    phase: 'result',
    ready: { host: false, guest: false },
  }
}

const gameOver = (state) => Math.max(state.players.host.score, state.players.guest.score) >= settingsOf(state).target

/** Apply an action from `who` ('host' | 'guest'). Invalid actions are ignored. */
export function apply(state, who, action) {
  switch (action.type) {
    case 'settings': {
      // Only the host changes settings, and only before the game starts.
      if (who !== 'host' || !['lobby', 'setup'].includes(state.phase)) return state
      const next = { ...settingsOf(state) }
      if (TIMER_OPTIONS.includes(action.timer)) next.timer = action.timer
      if (TARGET_OPTIONS.includes(action.target)) next.target = action.target
      return { ...state, settings: next }
    }
    case 'tick': {
      // Host's clock passed the deadline: everyone still guessing times out.
      if (state.phase !== 'guess' || !state.deadline || Date.now() < state.deadline) return state
      const pending = { ...state.pending }
      for (const p of BOTH) if (!done(state, p) && pending[p] == null) pending[p] = TIMEOUT
      return maybeReveal({ ...state, pending })
    }
    case 'join': {
      const players = {
        ...state.players,
        guest: { ...state.players.guest, name: (action.name || 'Guest').slice(0, 16), connected: true },
      }
      return { ...state, players, phase: state.phase === 'lobby' ? 'setup' : state.phase }
    }
    case 'presence': {
      return {
        ...state,
        players: { ...state.players, guest: { ...state.players.guest, connected: action.connected } },
      }
    }
    case 'setSecret': {
      if (state.phase !== 'setup' || state.secrets[who]) return state
      const word = normalizeWord(action.word)
      const n = lettersOf(word).length
      if (n < 2 || n > MAX_LETTERS) return state
      const category = (action.category || '').trim().slice(0, 24) || 'Anything'
      // strict: the word is in the dictionary, so guesses must be real words too.
      const secrets = { ...state.secrets, [who]: { word, category, strict: !!action.strict } }
      const next = { ...state, secrets }
      return secrets.host && secrets.guest ? { ...next, phase: 'guess', shot: 0, deadline: newDeadline(next) } : next
    }
    case 'lockGuess': {
      if (state.phase !== 'guess' || done(state, who) || state.pending[who] != null) return state
      const answer = lettersOf(state.secrets[opp(who)].word)
      const letters = lettersOf(normalizeWord(action.guess))
      if (letters.length !== answer.length) return state
      return maybeReveal({ ...state, pending: { ...state.pending, [who]: letters } })
    }
    case 'giveUp': {
      if (state.phase !== 'guess' || done(state, who)) return state
      return maybeReveal({
        ...state,
        gaveUp: { ...state.gaveUp, [who]: true },
        pending: { ...state.pending, [who]: null },
      })
    }
    case 'ready': {
      if (!['reveal', 'result', 'over'].includes(state.phase)) return state
      const ready = { ...state.ready, [who]: true }
      if (!(ready.host && ready.guest)) return { ...state, ready }
      if (state.phase === 'reveal') return scoreRound(state)
      if (state.phase === 'result') {
        if (gameOver(state)) return { ...state, phase: 'over', ready: { host: false, guest: false } }
        return { ...state, ...emptyRound(), round: state.round + 1 }
      }
      // phase === 'over' -> rematch
      return {
        ...state,
        ...emptyRound(),
        round: 1,
        players: {
          host: { ...state.players.host, score: 0 },
          guest: { ...state.players.guest, score: 0 },
        },
      }
    }
    default:
      return state
  }
}

/** What a single player is allowed to see. */
export function viewFor(state, me) {
  const them = opp(me)
  const myTargetSecret = state.secrets[them] // word I'm guessing
  const theirTargetSecret = state.secrets[me] // word I set for them
  const roundOver = ['reveal', 'result', 'over'].includes(state.phase)
  const rr = state.roundResult
  return {
    phase: state.phase,
    round: state.round,
    shot: state.shot,
    targetScore: settingsOf(state).target,
    settings: settingsOf(state),
    deadline: state.phase === 'guess' ? state.deadline : null,
    hostNow: Date.now(), // lets the guest convert the host's deadline to its own clock
    me: state.players[me],
    opp: state.players[them],
    myTarget: myTargetSecret
      ? {
          category: myTargetSecret.category,
          pattern: patternOf(myTargetSecret.word),
          strict: !!myTargetSecret.strict,
          word: roundOver || done(state, me) ? myTargetSecret.word : null,
        }
      : null,
    oppTarget: theirTargetSecret
      ? { category: theirTargetSecret.category, pattern: patternOf(theirTargetSecret.word), word: theirTargetSecret.word }
      : null,
    myGuesses: state.guesses[me],
    oppGuesses: state.guesses[them],
    meLocked: state.pending[me] != null,
    myPending: state.pending[me],
    oppLocked: state.pending[them] != null,
    meSolved: solved(state, me),
    oppSolved: solved(state, them),
    meGaveUp: state.gaveUp[me],
    oppGaveUp: state.gaveUp[them],
    meSetSecret: !!state.secrets[me],
    oppSetSecret: !!state.secrets[them],
    meReady: state.ready[me],
    oppReady: state.ready[them],
    roundResult: rr
      ? { me: rr[me], opp: rr[them], winner: rr.winner === me ? 'me' : rr.winner === them ? 'opp' : null }
      : null,
  }
}
