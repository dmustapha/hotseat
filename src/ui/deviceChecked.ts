// File: src/ui/deviceChecked.ts
// The store starts with availability 'unavailable' until the first real check returns. Screens use this flag so they
// say "checking" instead of flashing the no-Nano wording at a student whose laptop has Nano.
import { useSyncExternalStore } from 'react'

let checked = false
const subs = new Set<() => void>()

export function markDeviceChecked(): void {
  checked = true
  subs.forEach(fn => fn())
}

const subscribe = (fn: () => void): (() => void) => {
  subs.add(fn)
  return () => subs.delete(fn)
}
const read = (): boolean => checked

export const useDeviceChecked = (): boolean => useSyncExternalStore(subscribe, read, read)
