// Phone-to-phone networking with PeerJS (WebRTC data channels).
// The host registers a peer id derived from the room code; the guest
// connects to it. PeerJS's free cloud server is only used for the
// introduction — game messages go directly between the phones.
//
// Phones pause background tabs, which drops the link to the matchmaking
// server and often the phone-to-phone link too. Once a game exists those
// drops are never fatal: we keep retrying, and retry immediately when the
// tab becomes visible again.
import Peer from 'peerjs'

const PREFIX = 'twoshots-room-'
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ' // no I/O to avoid confusion
const RETRY_MS = 2500
// A healthy join opens in well under a second, but roughly 1 in 8 attempts
// silently stalls in PeerJS signaling; starting a fresh attempt fixes it.
const CONNECT_TIMEOUT_MS = 5000
// Before the first successful join, give up (and show an error) only after
// this many failed attempts, so one hiccup never looks like a failure.
const JOIN_ATTEMPTS = 4

export const randomCode = () =>
  Array.from({ length: 4 }, () => CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]).join('')

/** Bring a peer back to the matchmaking server if it dropped. Returns false if it must be recreated. */
function revive(peer) {
  if (!peer || peer.destroyed) return false
  if (peer.disconnected) {
    try {
      peer.reconnect()
    } catch {
      return false
    }
  }
  return true
}

function onVisible(fn) {
  const h = () => document.visibilityState === 'visible' && fn()
  document.addEventListener('visibilitychange', h)
  window.addEventListener('online', fn)
  window.addEventListener('pageshow', fn)
  return () => {
    document.removeEventListener('visibilitychange', h)
    window.removeEventListener('online', fn)
    window.removeEventListener('pageshow', fn)
  }
}

/**
 * Start hosting. Pass `code` to re-open an existing room (resume after reload).
 * Any number of guests can connect; each connection gets a `key`.
 * Callbacks: onReady(code), onGuestMessage(key, msg), onGuestStatus(key, connected),
 *            onStatus('connecting' | 'connected' | 'reconnecting'), onError(text)
 * Returns { send(key, msg), broadcast(msg), close(key), destroy() }.
 */
export function hostRoom({ code: fixedCode, onReady, onGuestMessage, onGuestStatus, onStatus, onError }) {
  let peer
  const conns = new Map() // key -> DataConnection
  let nextKey = 1
  let destroyed = false
  let established = false // room has been open at least once
  let code = fixedCode || randomCode()
  let idAttempts = 0
  let retryTimer = null

  const scheduleRetry = () => {
    clearTimeout(retryTimer)
    retryTimer = setTimeout(heal, RETRY_MS)
  }

  const heal = () => {
    if (destroyed) return
    if (peer && !peer.disconnected && !peer.destroyed) return
    onStatus('reconnecting')
    if (!revive(peer)) start()
    scheduleRetry()
  }

  const start = () => {
    peer?.destroy()
    const p = new Peer(PREFIX + code)
    peer = p
    p.on('open', () => {
      if (p !== peer) return
      clearTimeout(retryTimer)
      idAttempts = 0
      if (!established) {
        established = true
        onReady(code)
      }
      onStatus('connected')
    })
    p.on('connection', (c) => {
      const key = `c${nextKey++}`
      conns.set(key, c)
      c.on('open', () => conns.get(key) === c && onGuestStatus(key, true))
      c.on('data', (msg) => conns.get(key) === c && onGuestMessage(key, msg))
      const gone = () => {
        if (conns.get(key) !== c) return
        conns.delete(key)
        onGuestStatus(key, false)
      }
      c.on('close', gone)
      c.on('error', gone)
    })
    p.on('disconnected', () => p === peer && !destroyed && heal())
    p.on('error', (err) => {
      if (p !== peer || destroyed) return
      if (err.type === 'peer-unavailable') return
      if (err.type === 'unavailable-id') {
        if (!established && !fixedCode && idAttempts++ < 5) {
          code = randomCode() // brand-new room: just pick another code
          start()
        } else if (idAttempts++ < 40) {
          // Our own old session still holds the id for a few seconds; wait it out.
          onStatus('reconnecting')
          p.destroy()
          clearTimeout(retryTimer)
          retryTimer = setTimeout(start, RETRY_MS)
        } else {
          onError(`Room ${code} is no longer available.`)
        }
        return
      }
      if (err.type === 'browser-incompatible') return onError(friendlyError(err))
      if (!established && !fixedCode) return onError(friendlyError(err))
      heal()
    })
  }
  start()
  const stopWatching = onVisible(heal)

  const sendTo = (c, msg) => {
    if (!c?.open) return
    try {
      c.send(msg)
    } catch {
      /* connection closing */
    }
  }
  return {
    send: (key, msg) => sendTo(conns.get(key), msg),
    broadcast: (msg) => conns.forEach((c) => sendTo(c, msg)),
    close: (key) => {
      const c = conns.get(key)
      conns.delete(key)
      c?.close()
    },
    destroy: () => {
      destroyed = true
      clearTimeout(retryTimer)
      stopWatching()
      peer?.destroy()
    },
  }
}

/**
 * Join a room as guest. Callbacks:
 *  onMessage(msg), onStatus('connecting' | 'connected' | 'reconnecting'), onError(text)
 * `hello` is sent every time the connection (re)opens. Pass `rejoin: true`
 * when re-entering a game from a previous visit, so a missing host is retried.
 * Returns { send(msg), destroy() }.
 */
export function joinRoom(code, { hello, onMessage, onStatus, onError, rejoin = false }) {
  const target = PREFIX + code.toUpperCase()
  let peer = null
  let conn = null
  let destroyed = false
  let everConnected = rejoin
  let failures = 0
  let retryTimer = null

  const scheduleRetry = () => {
    clearTimeout(retryTimer)
    retryTimer = setTimeout(heal, RETRY_MS)
  }

  const connect = () => {
    if (destroyed || !peer || peer.disconnected || peer.destroyed) return
    if (conn?.open) return
    conn?.close()
    onStatus(everConnected ? 'reconnecting' : 'connecting')
    const c = peer.connect(target, { reliable: true })
    conn = c
    c.on('open', () => {
      if (conn !== c) return
      everConnected = true
      clearTimeout(retryTimer)
      onStatus('connected')
      c.send(hello())
    })
    c.on('data', (msg) => conn === c && onMessage(msg))
    const lost = () => {
      if (conn !== c || destroyed) return
      onStatus('reconnecting')
      scheduleRetry()
    }
    c.on('close', lost)
    c.on('error', lost)
    // A connection attempt can hang silently; retry if it hasn't opened.
    clearTimeout(retryTimer)
    retryTimer = setTimeout(heal, CONNECT_TIMEOUT_MS)
  }

  // Make sure we're registered with the matchmaker, then (re)connect.
  const heal = () => {
    if (destroyed) return
    if (conn?.open) return
    if (peer && !peer.destroyed && !peer.disconnected) return connect() // sets its own timeout
    if (!peer || peer.destroyed || !revive(peer)) start()
    scheduleRetry()
  }

  const start = () => {
    peer?.destroy()
    const p = new Peer()
    peer = p
    p.on('open', () => p === peer && connect())
    p.on('disconnected', () => p === peer && !destroyed && heal())
    p.on('error', (err) => {
      if (p !== peer || destroyed) return
      if (err.type === 'browser-incompatible') return onError(friendlyError(err))
      // The server takes ~6s to report a missing room, so confirm "no such room" twice, not 4 times.
      const limit = err.type === 'peer-unavailable' ? 2 : JOIN_ATTEMPTS
      if (!everConnected && ++failures >= limit) {
        return onError(
          err.type === 'peer-unavailable' ? `No game found with code ${code.toUpperCase()}.` : friendlyError(err),
        )
      }
      // Transient (server hiccup, host briefly backgrounded): quietly try again.
      onStatus(everConnected ? 'reconnecting' : 'connecting')
      scheduleRetry()
    })
  }
  start()
  const stopWatching = onVisible(heal)

  return {
    send: (msg) => conn?.open && conn.send(msg),
    destroy: () => {
      destroyed = true
      clearTimeout(retryTimer)
      stopWatching()
      peer?.destroy()
    },
  }
}

function friendlyError(err) {
  switch (err.type) {
    case 'network':
    case 'server-error':
    case 'socket-error':
    case 'socket-closed':
      return 'Can’t reach the matchmaking server. Check your connection.'
    case 'browser-incompatible':
      return 'This browser doesn’t support peer-to-peer connections.'
    default:
      return `Connection problem (${err.type || 'unknown'}).`
  }
}
