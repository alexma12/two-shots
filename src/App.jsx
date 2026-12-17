import { loadSavedSession, useSession } from './useSession'
import { Home } from './screens/Home'
import { Lobby } from './screens/Lobby'
import { Setup } from './screens/Setup'
import { Play } from './screens/Play'
import { Result, Over } from './screens/Result'
import { Scorebar } from './components/Scorebar'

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

  if (role === 'host' && view?.phase === 'lobby') return <Lobby code={code} onLeave={leave} view={view} dispatch={s.dispatch} />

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

  const screens = { setup: Setup, guess: Play, reveal: Play, result: Result, over: Over }
  const Screen = screens[view.phase]
  const meOffline = status === 'reconnecting'
  const offline = meOffline || (role === 'host' && !view.opp.connected)

  return (
    <div className="app">
      <Scorebar view={view} onLeave={leave} />
      {offline && (
        <div className="offline-banner">
          {meOffline ? 'Reconnecting…' : `${view.opp.name} disconnected. Waiting for them to come back…`}
        </div>
      )}
      {Screen && <Screen view={view} dispatch={s.dispatch} isHost={role === 'host'} />}
    </div>
  )
}
