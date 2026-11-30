// File: src/ui/Chip.tsx
import type { ReactNode } from 'react'
import { sourcePhrase } from './labels'
import type { Source } from '../domain/types'

export function Chip({ tone, children, title }: { tone: string; children: ReactNode; title?: string }) {
  return <span className={`chip ${tone}`} title={title}>{children}</span>
}

/** The path that answered. The text is the raw inferenceSource value, read from the response and never set by UI code. */
/** `detachMs` keeps the latency in the spoken label but leaves it to the caller to draw (the route slip sets it big, beside the stamp). */
export function SourceChip({ source, ms, label, detachMs }: { source: Source; ms?: number; label?: string; detachMs?: boolean }) {
  const what = label ? `${label} answered ` : 'Answered '
  return (
    <span className={`chip ${source}`}>
      <span aria-hidden="true">{sourcePhrase(source)}{ms !== undefined && !detachMs && <span className="ms">{ms} ms</span>}</span>
      <span className="sr-only">{`${what}${sourcePhrase(source)}${ms === undefined ? '' : ` in ${ms} milliseconds`}`}</span>
    </span>
  )
}
