import { loadSavedSession, useSession } from './useSession'
import { Home } from './screens/Home'
import { Lobby } from './screens/Lobby'
import { Setup } from './screens/Setup'
import { Play } from './screens/Play'
import { Result, Over } from './screens/Result'
import { Scorebar } from './components/Scorebar'
import { FloatingReactions } from './components/Reactions'

const initialCode = new URLSearchParams(location.search).get('room')?.toUpperCase().slice(0, 4) || ''

export default function App() {
  const s = useSession()
  const { role, view, status, code } = s

  const leave = () => {
    if (!view || view.phase === 'lobby' || confirm('Leave this game?')) {
      s.leave()
      history.replaceState(null, '', location.pathname)
    }
  }

  if (!role) {
    return (
      <Home
        onHost={s.host}
        onJoin={s.join}
        onResume={s.resume}
        saved={loadSavedSession()}
        error={s.error}
        initialCode={initialCode}
      />
    )
  }

  if (!view) {
    return (
      <main className="screen center">
        <div className="card waiting-card">
          <div className="big-emoji bob">🎯</div>
          <h2>{status === 'reconnecting' ? 'Reconnecting…' : `Joining ${code}…`}</h2>
          <span className="dots">
            <i />
            <i />
            <i />
          </span>
          <button className="btn link" onClick={leave}>
            Cancel
          </button>
        </div>
      </main>
    )
  }

  const offlineNames = view.players.filter((p) => !p.connected).map((p) => p.name)
  const meOffline = status === 'reconnecting'
  const banner = meOffline
    ? 'Reconnecting…'
    : offlineNames.length && view.phase !== 'lobby'
      ? `${offlineNames.join(', ')} disconnected. The game keeps going without them.`
      : null

  const screens = { lobby: Lobby, setup: Setup, guess: Play, reveal: Play, result: Result, over: Over }
  const Screen = screens[view.phase]
  const props = { view, dispatch: s.dispatch, onReact: s.react, code, onLeave: leave }

  return (
    <div className="app">
      {view.phase !== 'lobby' && <Scorebar view={view} onLeave={leave} />}
      {banner && <div className="offline-banner">{banner}</div>}
      {Screen && <Screen {...props} />}
      <FloatingReactions reactions={s.reactions} />
    </div>
  )
}
