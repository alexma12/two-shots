import { REACTIONS } from '../useSession'
import { haptic } from '../haptics'

/** Row of emoji buttons. */
export function ReactionBar({ onReact }) {
  return (
    <div className="reaction-bar" role="group" aria-label="Send a reaction">
      {REACTIONS.map((e) => (
        <button
          key={e}
          onClick={() => {
            haptic.tap()
            onReact(e)
          }}
          aria-label={`React ${e}`}
        >
          {e}
        </button>
      ))}
    </div>
  )
}

/** Emojis floating up the screen, from you and everyone else. */
export function FloatingReactions({ reactions }) {
  return (
    <div className="floaters" aria-live="polite">
      {reactions.map((r) => (
        <div key={r.key} className="floater" style={{ left: `${r.x}%` }}>
          <span className="emoji">{r.emoji}</span>
          <span className="from">{r.from}</span>
        </div>
      ))}
    </div>
  )
}
