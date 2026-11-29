// File: src/ui/Chip.tsx
import type { ReactNode } from 'react'
import { sourcePhrase } from './labels'
import type { Source } from '../domain/types'

export function Chip({ tone, children, title }: { tone: string; children: ReactNode; title?: string }) {
  return <span className={`chip ${tone}`} title={title}>{children}</span>
}

/** The path that answered. The text is the raw inferenceSource value, read from the response and never set by UI code. */
export function SourceChip({ source, ms, label }: { source: Source; ms?: number; label?: string }) {
  const what = label ? `${label} answered ` : 'Answered '
  return (
    <span className={`chip ${source}`} aria-label={`${what}${sourcePhrase(source)}${ms === undefined ? '' : ` in ${ms} milliseconds`}`}>
      {source}
      {ms !== undefined && <span className="ms">{ms} ms</span>}
    </span>
  )
}
