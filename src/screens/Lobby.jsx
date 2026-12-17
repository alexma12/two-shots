import { useEffect, useState } from 'react'
import QRCode from 'qrcode'
import { SettingsCard } from '../components/Settings'

export function Lobby({ code, onLeave, view, dispatch }) {
  const [qr, setQr] = useState(null)
  const [copied, setCopied] = useState(false)
  const url = code ? `${location.origin}${location.pathname}?room=${code}` : ''

  useEffect(() => {
    if (!url) return
    QRCode.toDataURL(url, { margin: 1, width: 360, color: { dark: '#1a1033', light: '#ffffff' } }).then(setQr)
  }, [url])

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
      {code ? (
        <div className="room-code">
          {code.split('').map((c, i) => (
            <span key={i} className="tile hit pop" style={{ animationDelay: `${i * 80}ms` }}>
              {c}
            </span>
          ))}
        </div>
      ) : (
        <div className="room-code loading">
          {[0, 1, 2, 3].map((i) => (
            <span key={i} className="tile" />
          ))}
        </div>
      )}
      <div className="card qr-card">
        {qr ? <img src={qr} alt="QR code to join" /> : <div className="qr-placeholder" />}
        <p>Scan with your partner’s camera, or enter the code on their phone.</p>
        <button className="btn ghost" onClick={share} disabled={!code}>
          {copied ? 'Link copied ✓' : 'Share invite link'}
        </button>
      </div>
      <SettingsCard settings={view.settings} dispatch={dispatch} />
      <p className="waiting">
        <span className="dots">
          <i />
          <i />
          <i />
        </span>
        Waiting for your partner to join
      </p>
    </main>
  )
}
