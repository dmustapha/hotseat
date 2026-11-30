// File: src/ui/debugHook.ts
// window.__hotseat lets a person inspect the routes and state from the console. It exists in dev and on the
// Diagnostics page only: leaving that page in a production build takes it away again.
import { summariseRoutes } from '../domain/routing'
import { speechDebug } from '../speech/recognizer'
import { store } from '../store/session-store'

interface HookHost {
  __hotseat?: unknown
}

const makeHook = () => ({
  get routes() {
    return summariseRoutes(store.get().routes).last
  },
  get state() {
    return store.get()
  },
  speech: speechDebug,
})

export function syncDebugHook(route: string, dev: boolean, host: HookHost = window as unknown as HookHost): void {
  if (dev || route === 'smoke') host.__hotseat = makeHook()
  else delete host.__hotseat
}
