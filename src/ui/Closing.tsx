// File: src/ui/Closing.tsx
// The closing card for the demo video: one line, one rule, a way back. Shown on its own, without the routing bar.
import { useEffect } from 'react'
import { go } from './hooks'
import LogoMark from './LogoMark'

export default function Closing() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') go('')
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
  return (
    <section className="closing" aria-labelledby="closing-title">
      <LogoMark className="closing-logo" />
      <h1 id="closing-title">A mark needs two checkers to agree.</h1>
      <p className="closing-rule">No quote, no mark.</p>
      <a className="btn-link closing-back" href="#/">Back</a>
    </section>
  )
}
