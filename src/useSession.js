import { useCallback, useEffect, useRef, useState } from 'react'
import { apply, initialState, viewFor } from './game'
import { hostRoom, joinRoom } from './net'
import { botDelay, botGuess, botSetWord, botTodos } from './bot'
import { haptic } from './haptics'

// The game is saved on the phone so that if the browser reloads a
// backgrounded tab, you can pick up where you left off.
const SAVE_KEY = 'twoshots-session-v2'
const SAVE_TTL_MS = 6 * 60 * 60 * 1000
export const REACTIONS = ['😂', '🔥', '😭', '😱', '👀', '🍻', '👏', '💀']

export function loadSavedSession() {
  try {
    const s = JSON.parse(localStorage.getItem(SAVE_KEY))
    if (s && Date.now() - s.savedAt < SAVE_TTL_MS && s.code) return s
  } catch {
    /* ignore */
  }
  return null
}
const saveSession = (s) => localStorage.setItem(SAVE_KEY, JSON.stringify({ ...s, savedAt: Date.now() }))
const clearSession = () => localStorage.removeItem(SAVE_KEY)

/** This phone's player id: stable across reloads so you rejoin as yourself. */
function clientId() {
  let id = localStorage.getItem('twoshots-client-id')
  if (!id) {
    id = `p-${Math.random().toString(36).slice(2, 10)}`
    localStorage.setItem('twoshots-client-id', id)
  }
  return id
}

/**
 * One hook for both roles.
 *  - host: owns the authoritative game state, applies everyone's actions,
 *          runs the bots, and sends each player their own filtered view.
 *  - guest: renders whatever view the host sends and forwards actions.
 */
export function useSession() {
  const [role, setRole] = useState(null) // null | 'host' | 'guest'
  const [code, setCode] = useState(null)
  const [hostState, setHostState] = useState(null)
  const [guestView, setGuestView] = useState(null)
  const [status, setStatus] = useState('idle') // idle | connecting | connected | reconnecting
  const [error, setError] = useState(null)
  const [reactions, setReactions] = useState([])
  const link = useRef(null)
  const players = useRef(new Map()) // host: connection key -> player id
  const botTimers = useRef(new Map()) // host: todo key -> timeout
  const hostStateRef = useRef(null)
  hostStateRef.current = hostState

  const showReaction = useCallback((emoji, from, mine) => {
    const key = `${Date.now()}-${Math.random()}`
    setReactions((r) => [...r.slice(-12), { key, emoji, from, mine, x: 10 + Math.random() * 80 }])
    setTimeout(() => setReactions((r) => r.filter((x) => x.key !== key)), 2600)
    if (!mine) haptic.notify()
  }, [])

  const reset = useCallback(() => {
    link.current?.destroy()
    link.current = null
    players.current.clear()
    botTimers.current.forEach(clearTimeout)
    botTimers.current.clear()
    clearSession()
    setRole(null)
    setCode(null)
    setHostState(null)
    setGuestView(null)
    setStatus('idle')
  }, [])

  const fail = useCallback(
    (text) => {
      setError(text)
      reset()
    },
    [reset],
  )

  /** Host a new game, or re-open a saved one with `resume = { code, state }`. */
  const host = useCallback(
    (name, resume) => {
      setError(null)
      setRole('host')
      setStatus('connecting')
      setCode(resume?.code || null)
      let start = resume ? resume.state : initialState(name)
      if (resume) {
        // Everyone else has to reconnect after a reload.
        for (const id of Object.keys(start.players)) start = apply(start, 'host', { type: 'presence', id, connected: false })
      }
      setHostState(start)
      link.current = hostRoom({
        code: resume?.code,
        onReady: setCode,
        onStatus: setStatus,
        onGuestMessage: (key, msg) => {
          if (msg?.t === 'action' && msg.action?.type === 'join') {
            const id = String(msg.action.id || '')
            if (!id.startsWith('p-')) return
            // Same player on a new connection (rejoin): drop the old one.
            for (const [k, pid] of players.current) if (pid === id && k !== key) link.current?.close(k)
            players.current.set(key, id)
            setHostState((s) => apply(s, id, { type: 'join', name: msg.action.name }))
            return
          }
          const id = players.current.get(key)
          if (!id) return
          if (msg?.t === 'action') setHostState((s) => apply(s, id, msg.action))
          if (msg?.t === 'react' && REACTIONS.includes(msg.emoji)) {
            const from = hostStateRef.current?.players[id]?.name || 'Someone'
            for (const k of players.current.keys()) if (k !== key) link.current?.send(k, { t: 'react', emoji: msg.emoji, from })
            showReaction(msg.emoji, from, false)
          }
        },
        onGuestStatus: (key, connected) => {
          if (connected) return // they announce themselves with a join
          const id = players.current.get(key)
          players.current.delete(key)
          if (id && ![...players.current.values()].includes(id)) {
            setHostState((s) => apply(s, 'host', { type: 'presence', id, connected: false }))
          }
        },
        onError: fail,
      })
    },
    [fail, showReaction],
  )

  const join = useCallback(
    (roomCode, name, rejoin = false) => {
      setError(null)
      setRole('guest')
      setStatus('connecting')
      const c = roomCode.toUpperCase()
      setCode(c)
      saveSession({ role: 'guest', code: c, name })
      const id = clientId()
      link.current = joinRoom(c, {
        rejoin,
        hello: () => ({ t: 'action', action: { type: 'join', id, name } }),
        onMessage: (msg) => {
          if (msg?.t === 'react') return showReaction(msg.emoji, msg.from, false)
          if (msg?.t !== 'view') return
          const v = msg.view
          // Convert the host's deadline to this phone's clock (the phones' clocks can differ).
          setGuestView({ ...v, deadlineAt: v.deadline ? Date.now() + (v.deadline - v.hostNow) : null })
        },
        onStatus: setStatus,
        onError: fail,
      })
    },
    [fail, showReaction],
  )

  // Host: send everyone their own view and save the game whenever state changes.
  useEffect(() => {
    if (role !== 'host' || !hostState) return
    for (const [key, id] of players.current) link.current?.send(key, { t: 'view', view: viewFor(hostState, id) })
    if (code) saveSession({ role: 'host', code, state: hostState })
  }, [role, hostState, code])

  // Host: enforce the guess timer. Fires at the deadline, and again whenever
  // the tab comes back (background tabs delay timers).
  const deadline = role === 'host' && hostState?.phase === 'guess' ? hostState.deadline : null
  useEffect(() => {
    if (!deadline) return
    const tick = () => setHostState((s) => apply(s, 'host', { type: 'tick' }))
    const t = setTimeout(tick, Math.max(0, deadline - Date.now()) + 50)
    const onVis = () => document.visibilityState === 'visible' && tick()
    document.addEventListener('visibilitychange', onVis)
    return () => {
      clearTimeout(t)
      document.removeEventListener('visibilitychange', onVis)
    }
  }, [deadline])

  // Host: let the bots take their turns after a short "thinking" pause.
  useEffect(() => {
    if (role !== 'host' || !hostState) return
    for (const todo of botTodos(hostState)) {
      if (botTimers.current.has(todo.key)) continue
      const t = setTimeout(() => {
        botTimers.current.delete(todo.key)
        setHostState((s) => {
          if (!botTodos(s).some((x) => x.key === todo.key)) return s // no longer needed
          return apply(s, todo.id, todo.kind === 'setup' ? botSetWord(s) : botGuess(s, todo.id))
        })
      }, botDelay(hostState, todo.kind))
      botTimers.current.set(todo.key, t)
    }
  }, [role, hostState])

  // Keep the screen awake during a game (where supported).
  useEffect(() => {
    if (!role || !('wakeLock' in navigator)) return
    let lock
    const grab = () =>
      navigator.wakeLock
        .request('screen')
        .then((l) => (lock = l))
        .catch(() => {})
    grab()
    const onVis = () => document.visibilityState === 'visible' && grab()
    document.addEventListener('visibilitychange', onVis)
    return () => {
      document.removeEventListener('visibilitychange', onVis)
      lock?.release().catch(() => {})
    }
  }, [role])

  useEffect(() => () => link.current?.destroy(), [])

  const dispatch = useCallback(
    (action) => {
      if (role === 'host') setHostState((s) => apply(s, 'host', action))
      else link.current?.send({ t: 'action', action })
    },
    [role],
  )

  const react = useCallback(
    (emoji) => {
      if (!REACTIONS.includes(emoji)) return
      if (role === 'host') {
        const from = hostStateRef.current?.players.host?.name || 'Host'
        link.current?.broadcast({ t: 'react', emoji, from })
      } else {
        link.current?.send({ t: 'react', emoji })
      }
      showReaction(emoji, 'You', true)
    },
    [role, showReaction],
  )

  /** Resume whatever game was saved on this phone. */
  const resume = useCallback(() => {
    const s = loadSavedSession()
    if (!s) return
    if (s.role === 'host') host(null, { code: s.code, state: s.state })
    else join(s.code, s.name, true)
  }, [host, join])

  const hostView = role === 'host' && hostState ? viewFor(hostState, 'host') : null
  const view = hostView ? { ...hostView, deadlineAt: hostView.deadline } : guestView

  return { role, code, view, status, error, host, join, resume, leave: reset, dispatch, react, reactions }
}
