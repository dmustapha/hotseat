// File: src/ui/useAppCheck.ts
import { useEffect, useState } from 'react'
import { appCheckStatus } from '../ai/hybrid'

export type AppCheckView = { tone: 'idle' | 'ok' | 'warn'; text: string; detail: string }

const CHECKING: AppCheckView = { tone: 'idle', text: 'checking', detail: 'Asking App Check for a token' }

/** App Check status for the Routing Board: checked once on load and again whenever data returns. */
export function useAppCheck(): AppCheckView {
  const [view, setView] = useState<AppCheckView>(CHECKING)
  useEffect(() => {
    let alive = true
    const check = (): void => {
      void appCheckStatus().then(s => {
        if (!alive) return
        setView(s === 'ok' ? { tone: 'ok', text: 'ok', detail: 'App Check minted a token for this origin' } : { tone: 'warn', text: 'needs attention', detail: s })
      })
    }
    check()
    window.addEventListener('online', check)
    return () => {
      alive = false
      window.removeEventListener('online', check)
    }
  }, [])
  return view
}
