// File: src/App.tsx
// TEMPORARY two-route shell (PLAN T2.6b part B): task 2.10 overwrites it with the full S13 file.
import { useEffect } from 'react'
import { summariseRoutes } from './domain/routing'
import { speechDebug } from './speech/recognizer'
import { actions, store } from './store/session-store'
import CalibrationPage from './ui/CalibrationPage'
import SmokePage from './ui/SmokePage'
import { useRoute } from './ui/hooks'
import './App.css'

function exposeDebugHook(): void {
  const hook = {
    get routes() {
      return summariseRoutes(store.get().routes).last
    },
    get state() {
      return store.get()
    },
    speech: speechDebug,
  }
  ;(window as unknown as { __hotseat: typeof hook }).__hotseat = hook
}

export default function App() {
  const route = useRoute()
  useEffect(() => {
    void actions.refreshDevice()
  }, [])
  useEffect(() => {
    if (import.meta.env.DEV || route === 'smoke') exposeDebugHook()
  }, [route])

  return (
    <div className="shell">
      <main>
        {route === 'calibration' ? <CalibrationPage /> : <SmokePage />}
      </main>
      <footer>
        Exam practice against your own notes. Seed topics are drafts.{' '}
        <a href="#/calibration">Judge it yourself</a> <a href="#/smoke">Diagnostics</a>
      </footer>
    </div>
  )
}
