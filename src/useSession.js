import { useCallback, useEffect, useRef, useState } from 'react'
import { apply, initialState, viewFor } from './game'
import { hostRoom, joinRoom } from './net'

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

  const reset = useCallback(() => {
    link.current?.destroy()
    link.current = null
    setRole(null)
    setCode(null)
    setHostState(null)
    setGuestView(null)
    setStatus('idle')
  }, [])

  const host = useCallback((name) => {
    setError(null)
    setRole('host')
    setStatus('connecting')
    setHostState(initialState(name))
    link.current = hostRoom({
      onReady: (c) => {
        setCode(c)
        setStatus('connected')
      },
      onGuestMessage: (msg) => {
        if (msg?.t === 'action') setHostState((s) => apply(s, 'guest', msg.action))
      },
      onGuestStatus: (connected) => setHostState((s) => apply(s, 'presence', { type: 'presence', connected })),
      onError: (text) => {
        setError(text)
        reset()
      },
    })
  }, [reset])

  const join = useCallback((roomCode, name) => {
    setError(null)
    setRole('guest')
    setCode(roomCode.toUpperCase())
    link.current = joinRoom(roomCode, {
      hello: () => ({ t: 'action', action: { type: 'join', name } }),
      onMessage: (msg) => {
        if (msg?.t === 'view') setGuestView(msg.view)
      },
      onStatus: setStatus,
      onError: (text) => {
        setError(text)
        reset()
      },
    })
  }, [reset])

  // Host: push the guest's filtered view whenever state changes.
  useEffect(() => {
    if (role === 'host' && hostState) link.current?.send({ t: 'view', view: viewFor(hostState, 'guest') })
  }, [role, hostState])

  // Keep the screen awake during a game (where supported).
  useEffect(() => {
    if (!role || !('wakeLock' in navigator)) return
    let lock
    const grab = () => navigator.wakeLock.request('screen').then((l) => (lock = l)).catch(() => {})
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

  const view = role === 'host' ? (hostState ? viewFor(hostState, 'host') : null) : guestView

  return { role, code, view, status, error, setError, host, join, leave: reset, dispatch }
}
