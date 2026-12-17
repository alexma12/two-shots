import { useEffect, useState } from 'react'
import QRCode from 'qrcode'
import { SettingsCard, settingsSummary } from '../components/Settings'
import { ReactionBar } from '../components/Reactions'
import { MAX_PLAYERS } from '../game'

export function Lobby({ code, onLeave, view, dispatch, onReact }) {
  const [qr, setQr] = useState(null)
  const [copied, setCopied] = useState(false)
  const url = code ? `${location.origin}${location.pathname}?room=${code}` : ''
  const { isHost, players } = view

  useEffect(() => {
    if (!url || !isHost) return
    QRCode.toDataURL(url, { margin: 1, width: 360, color: { dark: '#1a1033', light: '#ffffff' } }).then(setQr)
  }, [url, isHost])

  const share = async () => {
    if (navigator.share) {
      try {
        await navigator.share({ title: 'Two Shots', text: `Join my Two Shots game! Code: ${code}`, url })
        return
      } catch {
        /* cancelled */
      }
    }
    await navigator.clipboard?.writeText(url)
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }

  return (
    <main className="screen lobby">
      <button className="icon-btn corner" onClick={onLeave} aria-label="Leave">
        ✕
      </button>
      <p className="eyebrow">Room code</p>
      <div className="room-code">
        {(code || '····').split('').map((c, i) => (
          <span key={i} className={`tile ${code ? 'hit pop' : ''}`} style={{ animationDelay: `${i * 80}ms` }}>
            {code ? c : ''}
          </span>
        ))}
      </div>

      {isHost && (
        <div className="card qr-card">
          {qr ? <img src={qr} alt="QR code to join" /> : <div className="qr-placeholder" />}
          <p>Scan with a camera, or enter the code on another phone.</p>
          <button className="btn ghost" onClick={share} disabled={!code}>
            {copied ? 'Link copied ✓' : 'Share invite link'}
          </button>
        </div>
      )}

      <div className="card players-card">
        <div className="board-head">
          <span className="label">
            Players · {players.length}/{MAX_PLAYERS}
          </span>
          {isHost && players.length < MAX_PLAYERS && (
            <button className="btn ghost small-btn" onClick={() => dispatch({ type: 'addBot' })}>
              + Add bot 🤖
            </button>
          )}
        </div>
        <ul className="player-list">
          {players.map((p) => (
            <li key={p.id} className={p.connected ? '' : 'offline'}>
              <span className="avatar">{p.bot ? '🤖' : p.name.slice(0, 1).toUpperCase()}</span>
              <span className="pname">
                {p.name.replace(' 🤖', '')}
                {p.isMe && <em> (you)</em>}
                {p.id === 'host' && <em> · host</em>}
                {!p.connected && <em> · offline</em>}
              </span>
              {isHost && p.id !== 'host' && (
                <button className="icon-btn" aria-label={`Remove ${p.name}`} onClick={() => dispatch({ type: 'removePlayer', id: p.id })}>
                  ✕
                </button>
              )}
            </li>
          ))}
        </ul>
      </div>

      {isHost ? (
        <>
          <SettingsCard settings={view.settings} dispatch={dispatch} />
          <button className="btn primary big sticky-bottom" disabled={!view.start?.ok} onClick={() => dispatch({ type: 'start' })}>
            {view.start?.ok ? `Start ${view.modeName} →` : view.start?.reason}
          </button>
        </>
      ) : (
        <div className="card waiting-card">
          <p className="muted small">{settingsSummary(view.settings)}</p>
          <p className="waiting">
            <span className="dots">
              <i />
              <i />
              <i />
            </span>
            Waiting for the host to start
          </p>
        </div>
      )}
      <ReactionBar onReact={onReact} />
    </main>
  )
}
