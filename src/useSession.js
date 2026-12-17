import { useCallback, useEffect, useRef, useState } from 'react'
import { apply, initialState, viewFor } from './game'
import { hostRoom, joinRoom } from './net'

// The game is saved on the phone so that if the browser reloads a
// backgrounded tab, you can pick up where you left off.
const SAVE_KEY = 'twoshots-session'
const SAVE_TTL_MS = 6 * 60 * 60 * 1000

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

/**
 * One hook for both roles.
 *  - host: owns the authoritative game state, applies everyone's actions,
 *          and sends the guest its own filtered view.
 *  - guest: just renders whatever view the host sends and forwards actions.
 */
export function useSession() {
  const [role, setRole] = useState(null) // null | 'host' | 'guest'
  const [code, setCode] = useState(null)
  const [hostState, setHostState] = useState(null)
  const [guestView, setGuestView] = useState(null)
  const [status, setStatus] = useState('idle') // idle | connecting | connected | reconnecting
  const [error, setError] = useState(null)
  const link = useRef(null)
  const guestName = useRef(null)

  const reset = useCallback(() => {
    link.current?.destroy()
    link.current = null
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
      setHostState(resume ? apply(resume.state, 'host', { type: 'presence', connected: false }) : initialState(name))
      link.current = hostRoom({
        code: resume?.code,
        onReady: setCode,
        onStatus: setStatus,
        onGuestMessage: (msg) => {
          if (msg?.t === 'action') setHostState((s) => apply(s, 'guest', msg.action))
        },
        onGuestStatus: (connected) => setHostState((s) => apply(s, 'host', { type: 'presence', connected })),
        onError: fail,
      })
    },
    [fail],
  )

  const join = useCallback(
    (roomCode, name, rejoin = false) => {
      setError(null)
      setRole('guest')
      setStatus('connecting')
      const c = roomCode.toUpperCase()
      setCode(c)
      guestName.current = name
      saveSession({ role: 'guest', code: c, name })
      link.current = joinRoom(c, {
        rejoin,
        hello: () => ({ t: 'action', action: { type: 'join', name } }),
        onMessage: (msg) => {
          if (msg?.t !== 'view') return
          const v = msg.view
          // Convert the host's deadline to this phone's clock (the phones' clocks can differ).
          setGuestView({ ...v, deadlineAt: v.deadline ? Date.now() + (v.deadline - v.hostNow) : null })
        },
        onStatus: setStatus,
        onError: fail,
      })
    },
    [fail],
  )

  // Host: push the guest's filtered view and save the game whenever state changes.
  useEffect(() => {
    if (role !== 'host' || !hostState) return
    link.current?.send({ t: 'view', view: viewFor(hostState, 'guest') })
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

  /** Resume whatever game was saved on this phone. */
  const resume = useCallback(() => {
    const s = loadSavedSession()
    if (!s) return
    if (s.role === 'host') host(null, { code: s.code, state: s.state })
    else join(s.code, s.name, true)
  }, [host, join])

  const hostView = role === 'host' && hostState ? viewFor(hostState, 'host') : null
  const view = hostView ? { ...hostView, deadlineAt: hostView.deadline } : guestView

  return { role, code, view, status, error, host, join, resume, leave: reset, dispatch }
}
