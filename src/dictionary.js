// Word checks against the Free Dictionary API (https://dictionaryapi.dev).
// Results: 'yes' (found), 'no' (not a word), 'unknown' (API unreachable,
// rate-limited, etc.). Callers treat 'unknown' as allowed so the game never
// blocks on someone else's server.

const API = 'https://api.dictionaryapi.dev/api/v2/entries/en/'
const CACHE_KEY = 'twoshots-dict'
const TIMEOUT_MS = 4000

const cache = new Map()
try {
  for (const [w, r] of Object.entries(JSON.parse(localStorage.getItem(CACHE_KEY)) || {})) cache.set(w, r)
} catch {
  /* ignore */
}
const persist = () => {
  try {
    // Keep the most recent 2000 lookups.
    const entries = [...cache.entries()].slice(-2000)
    localStorage.setItem(CACHE_KEY, JSON.stringify(Object.fromEntries(entries)))
  } catch {
    /* storage full or unavailable */
  }
}

async function lookup(word) {
  const w = word.toLowerCase()
  if (cache.has(w)) return cache.get(w)
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS)
  try {
    const res = await fetch(API + encodeURIComponent(w), { signal: ctrl.signal })
    const result = res.ok ? 'yes' : res.status === 404 ? 'no' : 'unknown'
    if (result !== 'unknown') {
      cache.set(w, result)
      persist()
    }
    return result
  } catch {
    return 'unknown'
  } finally {
    clearTimeout(timer)
  }
}

/**
 * Check a word or phrase. Phrases are checked word by word, so
 * "ICE CREAM" or "HOT DOGS" pass if every part is a real word.
 */
export async function checkWord(text) {
  const parts = text.trim().split(/\s+/).filter(Boolean)
  if (!parts.length) return 'no'
  const results = await Promise.all(parts.map(lookup))
  if (results.includes('no')) return 'no'
  if (results.includes('unknown')) return 'unknown'
  return 'yes'
}

/** Re-insert the pattern's spaces into a letters-only guess: ("ICECREAM", "___ _____") -> "ICE CREAM". */
export function withSpaces(letters, pattern) {
  let i = 0
  return pattern.replace(/[^ ]/g, () => letters[i++] || '')
}
