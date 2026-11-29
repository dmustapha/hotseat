// File: src/ui/hooks.ts
import { useSyncExternalStore } from 'react'
import { store } from '../store/session-store'
import type { AppState } from '../store/session-store'

export const useApp = (): AppState => useSyncExternalStore(store.subscribe, store.get)

const subscribeHash = (fn: () => void): (() => void) => {
  window.addEventListener('hashchange', fn)
  return () => window.removeEventListener('hashchange', fn)
}

export const useRoute = (): string => {
  const hash = useSyncExternalStore(subscribeHash, () => window.location.hash)
  // '#/viva/' and '#/viva?x=1' are the Viva too, not a 404.
  return hash.replace(/^#\/?/, '').replace(/[?].*$/, '').replace(/\/+$/, '') || 'home'
}

export const go = (route: string): void => {
  window.location.hash = `#/${route}`
}
