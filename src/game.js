// Pure game logic for Two Shots. The host's phone owns the state and runs
// `apply`; each player only ever receives `viewFor(state, id)`, so secret
// words never reach a phone that is guessing them.
//
// Modes
//  - speed:  the app picks one word, everyone races. 1st/2nd/3rd to solve
//            score 3/2/1. You see others' colors but not their letters.
//  - master: one rotating "word master" picks a word, everyone else races
//            (3/2/1). The master scores +2 if some but not all solve it.
//  - duel:   two players pick a word for each other; fewest guesses wins.

import { pickWord } from './words.js'

export const MAX_PLAYERS = 8
export const MAX_LETTERS = 16 // hard limit; the host picks a lower cap in settings
export const MODES = {
  speed: { name: 'Speed round', min: 2, max: MAX_PLAYERS, blurb: 'Same word for everyone. First to solve wins.' },
  master: { name: 'Word master', min: 3, max: MAX_PLAYERS, blurb: 'One player picks the word, everyone else races.' },
  duel: { name: 'Duel', min: 2, max: 2, blurb: 'Pick a word for each other. Fewest guesses wins.' },
}
export const RANK_POINTS = [3, 2, 1]
export const MASTER_POINTS = 2

// Host-chosen settings. timer = seconds per guess (0 = off). length = rounds
// to play (speed / master) or round wins needed (duel). mystery = hide the
// category until after your first guess (not in duel, where you pick the
// category for each other). maxLetters = longest word allowed.
export const DEFAULT_SETTINGS = { mode: 'speed', timer: 120, length: 5, mystery: false, maxLetters: 8 }
export const TIMER_OPTIONS = [0, 60, 120, 180, 300]
export const LENGTH_OPTIONS = [3, 5, 7, 10]
export const MAX_LETTER_OPTIONS = [5, 6, 7, 8, 10, 12]

const TIMEOUT = '__timeout__' // pending marker for a guess that ran out of time
const GAME_WORD = '__game__' // secrets key for a word the app picked
const BOT_NAMES = ['Robo', 'Beep', 'Chip', 'Byte', 'Sprocket', 'Widget', 'Bolt']

export const settingsOf = (state) => ({ ...DEFAULT_SETTINGS, ...state.settings })
export const mysteryOn = (settings) => !!settings.mystery && settings.mode !== 'duel'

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

// ---------------------------------------------------------------- state

const emptyRound = () => ({
  shot: 0, // how many guess turns have been revealed this round
  master: null, // word master's id (master mode)
  secrets: {}, // setterId | GAME_WORD -> { word, category, strict }
  targets: {}, // guesserId -> key into secrets
  guesses: {}, // id -> revealed guesses
  pending: {}, // id -> locked-in letters (or TIMEOUT) for the current turn
  lockedAt: {}, // id -> host time of lock-in (breaks ties in races)
  gaveUp: {},
  ready: {},
  roundResult: null,
  deadline: null, // host-clock ms when the current guess must be locked in
})

export function initialState(hostName, settings = DEFAULT_SETTINGS) {
  return {
    ...emptyRound(),
    phase: 'lobby',
    round: 0,
    settings: { ...DEFAULT_SETTINGS, ...settings },
    order: ['host'],
    players: { host: { name: hostName || 'Host', score: 0, connected: true } },
    usedWords: [],
  }
}

const ids = (state) => state.order.filter((id) => state.players[id])
const guessers = (state) => Object.keys(state.targets)
const targetOf = (state, id) => state.secrets[state.targets[id]]
const solvedIndex = (state, id) => (state.guesses[id] || []).findIndex((g) => g.correct)
const solved = (state, id) => solvedIndex(state, id) >= 0
const done = (state, id) => solved(state, id) || !!state.gaveUp[id]
const isBot = (state, id) => !!state.players[id]?.bot
/** Setters whose word the round still needs (duel: both, master: the master). */
const neededSetters = (state) => [...new Set(Object.values(state.targets))].filter((k) => k !== GAME_WORD)

const newDeadline = (state) => {
  const t = settingsOf(state).timer
  return t ? Date.now() + t * 1000 : null
}

export function canStart(state) {
  const mode = MODES[settingsOf(state).mode]
  const n = ids(state).length
  if (n < mode.min) return { ok: false, reason: `${mode.name} needs at least ${mode.min} players` }
  if (n > mode.max) return { ok: false, reason: `${mode.name} is for exactly ${mode.max} players` }
  return { ok: true }
}

function startRound(state) {
  const { mode } = settingsOf(state)
  const players = ids(state)
  const base = { ...state, ...emptyRound(), round: state.round + 1 }
  if (mode === 'speed') {
    const { word, category } = pickWord(state.usedWords, null, settingsOf(state).maxLetters)
    return {
      ...base,
      secrets: { [GAME_WORD]: { word, category, strict: true } },
      targets: Object.fromEntries(players.map((id) => [id, GAME_WORD])),
      usedWords: [...state.usedWords, word].slice(-200),
      phase: 'guess',
      deadline: newDeadline(state),
    }
  }
  if (mode === 'master') {
    const master = players[(base.round - 1) % players.length]
    return {
      ...base,
      master,
      targets: Object.fromEntries(players.filter((id) => id !== master).map((id) => [id, master])),
      phase: 'setup',
    }
  }
  // duel
  const [a, b] = players
  return { ...base, targets: { [a]: b, [b]: a }, phase: 'setup' }
}

/** Reveal everyone's locked guesses at once when nobody still guessing is undecided. */
function maybeReveal(state) {
  const live = guessers(state).filter((id) => !done(state, id) && state.players[id]?.connected)
  if (live.some((id) => state.pending[id] == null)) return state
  const guesses = { ...state.guesses }
  let revealedAny = false
  for (const id of guessers(state)) {
    const pend = state.pending[id]
    if (pend == null) continue
    revealedAny = true
    const prior = guesses[id] || []
    if (pend === TIMEOUT) {
      guesses[id] = [...prior, { letters: '', fb: [], correct: false, timedOut: true }]
      continue
    }
    const answer = lettersOf(targetOf(state, id).word)
    guesses[id] = [
      ...prior,
      { letters: pend, fb: scoreGuess(pend, answer), correct: pend === answer, at: state.lockedAt[id] },
    ]
  }
  // Nothing new to show (e.g. the last player still guessing gave up): the round may still be over.
  const next = revealedAny ? { ...state, guesses, pending: {}, lockedAt: {}, shot: state.shot + 1 } : state
  if (guessers(next).every((id) => done(next, id))) {
    return { ...next, phase: 'reveal', deadline: null, ready: {} }
  }
  return revealedAny ? { ...next, deadline: newDeadline(next) } : state
}

function scoreRound(state) {
  const { mode } = settingsOf(state)
  const players = Object.fromEntries(Object.entries(state.players).map(([id, p]) => [id, { ...p }]))
  const gs = guessers(state)
  // Earlier turn wins; within a turn, whoever locked in first.
  const solvers = gs
    .filter((id) => solved(state, id))
    .sort((a, b) => {
      const ia = solvedIndex(state, a)
      const ib = solvedIndex(state, b)
      if (ia !== ib) return ia - ib
      return (state.guesses[a][ia].at || 0) - (state.guesses[b][ib].at || 0)
    })
  const points = {}
  let masterPoints = 0
  if (mode === 'duel') {
    const [a, b] = gs
    const tries = (id) => (solved(state, id) ? solvedIndex(state, id) + 1 : Infinity)
    if (tries(a) !== tries(b)) points[tries(a) < tries(b) ? a : b] = 1
  } else {
    solvers.forEach((id, i) => {
      if (RANK_POINTS[i]) points[id] = RANK_POINTS[i]
    })
    if (mode === 'master' && solvers.length > 0 && solvers.length < gs.length) {
      masterPoints = MASTER_POINTS
      points[state.master] = (points[state.master] || 0) + MASTER_POINTS
    }
  }
  for (const [id, p] of Object.entries(points)) if (players[id]) players[id].score += p
  const ranking = [...solvers, ...gs.filter((id) => !solved(state, id))].map((id) => ({
    id,
    solved: solved(state, id),
    attempts: solved(state, id) ? solvedIndex(state, id) + 1 : (state.guesses[id] || []).length,
    gaveUp: !!state.gaveUp[id],
    points: mode === 'master' && id === state.master ? 0 : points[id] || 0,
    word: targetOf(state, id).word,
  }))
  return {
    ...state,
    players,
    roundResult: { ranking, master: state.master, masterPoints, winners: Object.keys(points) },
    phase: 'result',
    ready: {},
  }
}

function gameOver(state) {
  const { mode, length } = settingsOf(state)
  if (mode === 'duel') return ids(state).some((id) => state.players[id].score >= length)
  return state.round >= length
}

/** Everyone who must tap "ready" has (bots and disconnected players don't hold things up). */
const allReady = (state, ready) =>
  ids(state).every((id) => ready[id] || isBot(state, id) || !state.players[id].connected)

// ---------------------------------------------------------------- actions

/** Apply an action from player `who`. Invalid actions are ignored. */
export function apply(state, who, action) {
  switch (action.type) {
    case 'join': {
      const existing = state.players[who]
      if (!existing && ids(state).length >= MAX_PLAYERS) return state
      const name = (action.name || 'Player').trim().slice(0, 16) || 'Player'
      return {
        ...state,
        order: existing ? state.order : [...state.order, who],
        players: { ...state.players, [who]: { score: 0, ...existing, name, connected: true } },
      }
    }
    case 'presence': {
      const p = state.players[action.id]
      if (!p || p.bot || action.id === 'host') return state
      const next = { ...state, players: { ...state.players, [action.id]: { ...p, connected: action.connected } } }
      // Someone dropping out shouldn't leave everyone waiting on their guess.
      return next.phase === 'guess' && !action.connected ? maybeReveal(next) : next
    }
    case 'addBot': {
      if (who !== 'host' || state.phase !== 'lobby' || ids(state).length >= MAX_PLAYERS) return state
      let n = 1
      while (state.players[`bot-${n}`]) n++
      const id = `bot-${n}`
      const name = `${BOT_NAMES[(n - 1) % BOT_NAMES.length]} 🤖`
      return {
        ...state,
        order: [...state.order, id],
        players: { ...state.players, [id]: { name, score: 0, connected: true, bot: true } },
      }
    }
    case 'removePlayer': {
      if (who !== 'host' || state.phase !== 'lobby' || action.id === 'host' || !state.players[action.id]) return state
      const players = { ...state.players }
      delete players[action.id]
      return { ...state, players, order: state.order.filter((id) => id !== action.id) }
    }
    case 'settings': {
      if (who !== 'host' || state.phase !== 'lobby') return state
      const s = { ...settingsOf(state) }
      if (MODES[action.mode]) s.mode = action.mode
      if (TIMER_OPTIONS.includes(action.timer)) s.timer = action.timer
      if (LENGTH_OPTIONS.includes(action.length)) s.length = action.length
      if (typeof action.mystery === 'boolean') s.mystery = action.mystery
      if (MAX_LETTER_OPTIONS.includes(action.maxLetters)) s.maxLetters = action.maxLetters
      return { ...state, settings: s }
    }
    case 'start': {
      if (who !== 'host' || state.phase !== 'lobby' || !canStart(state).ok) return state
      const players = Object.fromEntries(Object.entries(state.players).map(([id, p]) => [id, { ...p, score: 0 }]))
      return startRound({ ...state, players, round: 0 })
    }
    case 'setSecret': {
      if (state.phase !== 'setup' || !neededSetters(state).includes(who) || state.secrets[who]) return state
      const word = normalizeWord(action.word)
      const n = lettersOf(word).length
      if (n < 2 || n > Math.min(MAX_LETTERS, settingsOf(state).maxLetters)) return state
      const category = (action.category || '').trim().slice(0, 24) || 'Anything'
      // strict: the word is in the dictionary, so guesses must be real words too.
      const secrets = { ...state.secrets, [who]: { word, category, strict: !!action.strict } }
      const next = { ...state, secrets }
      return neededSetters(next).every((k) => secrets[k])
        ? { ...next, phase: 'guess', shot: 0, deadline: newDeadline(next) }
        : next
    }
    case 'lockGuess': {
      if (state.phase !== 'guess' || !(who in state.targets) || done(state, who) || state.pending[who] != null) {
        return state
      }
      const answer = lettersOf(targetOf(state, who).word)
      const letters = lettersOf(normalizeWord(action.guess))
      if (letters.length !== answer.length) return state
      return maybeReveal({
        ...state,
        pending: { ...state.pending, [who]: letters },
        lockedAt: { ...state.lockedAt, [who]: Date.now() },
      })
    }
    case 'giveUp': {
      if (state.phase !== 'guess' || !(who in state.targets) || done(state, who)) return state
      const pending = { ...state.pending }
      delete pending[who]
      return maybeReveal({ ...state, gaveUp: { ...state.gaveUp, [who]: true }, pending })
    }
    case 'tick': {
      // Host's clock passed the deadline: everyone still guessing times out.
      if (state.phase !== 'guess' || !state.deadline || Date.now() < state.deadline) return state
      const pending = { ...state.pending }
      for (const id of guessers(state)) if (!done(state, id) && pending[id] == null) pending[id] = TIMEOUT
      return maybeReveal({ ...state, pending })
    }
    case 'ready': {
      if (!['reveal', 'result', 'over'].includes(state.phase)) return state
      const ready = { ...state.ready, [who]: true }
      if (!allReady(state, ready)) return { ...state, ready }
      if (state.phase === 'reveal') return scoreRound(state)
      if (state.phase === 'result') return gameOver(state) ? { ...state, phase: 'over', ready: {} } : startRound(state)
      // phase === 'over': back to the lobby so the host can change mode or players.
      return { ...state, ...emptyRound(), phase: 'lobby', round: 0 }
    }
    default:
      return state
  }
}

// ---------------------------------------------------------------- views

function statusOf(state, id) {
  if (!(id in state.targets)) return state.master === id ? 'master' : 'watching'
  if (solved(state, id)) return 'solved'
  if (state.gaveUp[id]) return 'gaveUp'
  if (state.pending[id] != null) return 'locked'
  return 'thinking'
}

/** What a single player is allowed to see. */
export function viewFor(state, me) {
  const settings = settingsOf(state)
  const roundOver = ['reveal', 'result', 'over'].includes(state.phase)
  const myTargetSecret = me in state.targets ? targetOf(state, me) : null
  const myGuesses = state.guesses[me] || []
  const iDone = done(state, me)
  // Others guessing the same word as me: show their colors only, never letters.
  const canSeeLetters = (id) =>
    roundOver || !(me in state.targets) || state.targets[id] !== state.targets[me]
  const name = (id) => state.players[id]?.name

  return {
    phase: state.phase,
    round: state.round,
    shot: state.shot,
    settings,
    modeName: MODES[settings.mode].name,
    myId: me,
    isHost: me === 'host',
    start: me === 'host' && state.phase === 'lobby' ? canStart(state) : null,
    me: state.players[me],
    players: ids(state).map((id) => {
      const t = id in state.targets ? targetOf(state, id) : null
      return {
        id,
        name: state.players[id].name,
        score: state.players[id].score,
        connected: state.players[id].connected,
        bot: !!state.players[id].bot,
        isMe: id === me,
        isMaster: state.master === id,
        status: state.phase === 'guess' || roundOver ? statusOf(state, id) : null,
        ready: !!state.ready[id] || !!state.players[id].bot,
        guessCount: (state.guesses[id] || []).length,
        pattern: t ? patternOf(t.word) : null,
        // You can see the word someone is guessing if you set it.
        targetWord: t && (roundOver || state.targets[id] === me) ? t.word : null,
        rows: (state.guesses[id] || []).map((g) =>
          canSeeLetters(id) ? g : { letters: '', fb: g.fb, correct: g.correct, timedOut: g.timedOut },
        ),
      }
    }),
    master: state.master ? { id: state.master, name: name(state.master) } : null,
    myTarget: myTargetSecret
      ? {
          category: mysteryOn(settings) && myGuesses.length === 0 && !roundOver ? null : myTargetSecret.category,
          pattern: patternOf(myTargetSecret.word),
          strict: !!myTargetSecret.strict,
          word: roundOver || iDone ? myTargetSecret.word : null,
        }
      : null,
    mySecret: state.secrets[me] || null,
    // Setup: who I'm picking for, and who we're still waiting on.
    mustSetWord: state.phase === 'setup' && neededSetters(state).includes(me) && !state.secrets[me],
    setFor:
      settings.mode === 'duel'
        ? name(Object.keys(state.targets).find((id) => state.targets[id] === me))
        : 'everyone',
    waitingOn: neededSetters(state)
      .filter((k) => !state.secrets[k])
      .map(name),
    myGuesses,
    meLocked: state.pending[me] != null,
    myPending: state.pending[me] === TIMEOUT ? null : state.pending[me],
    meSolved: solved(state, me),
    meGaveUp: !!state.gaveUp[me],
    meReady: !!state.ready[me],
    deadline: state.phase === 'guess' ? state.deadline : null,
    hostNow: Date.now(), // lets guests convert the host's deadline to their own clock
    roundResult: state.roundResult
      ? {
          ...state.roundResult,
          ranking: state.roundResult.ranking.map((r) => ({ ...r, name: name(r.id), isMe: r.id === me })),
          masterName: name(state.roundResult.master),
        }
      : null,
  }
}

// Exposed for the bot, which plays inside the host's phone.
export const internals = { guessers, targetOf, done, neededSetters, solved }
