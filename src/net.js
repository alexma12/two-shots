// Phone-to-phone networking with PeerJS (WebRTC data channels).
// The host registers a peer id derived from the room code; the guest
// connects to it. PeerJS's free cloud server is only used for the
// introduction — game messages go directly between the phones.
import Peer from 'peerjs'

const PREFIX = 'twoshots-room-'
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ' // no I/O to avoid confusion

export const randomCode = () =>
  Array.from({ length: 4 }, () => CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]).join('')

/**
 * Start hosting. Callbacks:
 *  onReady(code), onGuestMessage(msg), onGuestStatus(connected), onError(text)
 * Returns { send(msg), destroy() }.
 */
export function hostRoom({ onReady, onGuestMessage, onGuestStatus, onError }) {
  let peer
  let conn = null
  let destroyed = false
  let attempts = 0

  const start = () => {
    const code = randomCode()
    peer = new Peer(PREFIX + code)
    peer.on('open', () => onReady(code))
    peer.on('connection', (c) => {
      // A newer connection replaces an older one (lets the guest rejoin).
      if (conn && conn !== c) conn.close()
      conn = c
      c.on('open', () => onGuestStatus(true))
      c.on('data', (msg) => conn === c && onGuestMessage(msg))
      c.on('close', () => conn === c && onGuestStatus(false))
      c.on('error', () => conn === c && onGuestStatus(false))
    })
    peer.on('disconnected', () => !destroyed && peer.reconnect())
    peer.on('error', (err) => {
      if (err.type === 'unavailable-id' && attempts++ < 5) {
        peer.destroy()
        start()
      } else if (err.type !== 'peer-unavailable') {
        onError(friendlyError(err))
      }
    })
  }
  start()

  return {
    send: (msg) => conn?.open && conn.send(msg),
    destroy: () => {
      destroyed = true
      peer?.destroy()
    },
  }
}

/**
 * Join a room as guest. Callbacks:
 *  onMessage(msg), onStatus('connecting' | 'connected' | 'reconnecting'), onError(text)
 * `hello` is sent every time the connection (re)opens.
 * Returns { send(msg), destroy() }.
 */
export function joinRoom(code, { hello, onMessage, onStatus, onError }) {
  const peer = new Peer()
  let conn = null
  let destroyed = false
  let everConnected = false
  let retryTimer = null

  const connect = () => {
    if (destroyed) return
    onStatus(everConnected ? 'reconnecting' : 'connecting')
    const c = peer.connect(PREFIX + code.toUpperCase(), { reliable: true })
    conn = c
    c.on('open', () => {
      everConnected = true
      onStatus('connected')
      c.send(hello())
    })
    c.on('data', (msg) => conn === c && onMessage(msg))
    const lost = () => {
      if (conn !== c || destroyed) return
      onStatus('reconnecting')
      clearTimeout(retryTimer)
      retryTimer = setTimeout(connect, 2000)
    }
    c.on('close', lost)
    c.on('error', lost)
  }

  peer.on('open', connect)
  peer.on('disconnected', () => !destroyed && peer.reconnect())
  peer.on('error', (err) => {
    if (err.type === 'peer-unavailable') {
      if (everConnected) {
        // Host is briefly away; keep trying.
        clearTimeout(retryTimer)
        retryTimer = setTimeout(connect, 2000)
      } else {
        onError(`No game found with code ${code.toUpperCase()}.`)
      }
    } else {
      onError(friendlyError(err))
    }
  })

  return {
    send: (msg) => conn?.open && conn.send(msg),
    destroy: () => {
      destroyed = true
      clearTimeout(retryTimer)
      peer.destroy()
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
