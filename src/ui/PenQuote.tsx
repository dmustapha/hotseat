// File: src/ui/PenQuote.tsx
// A receipt: the red pen draws under the exact words that earned a mark. One line per wrapped line, drawn in reading order, compositor-only (scaleX). Never replays on remount.
import { useLayoutEffect, useRef, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'

type PenRect = { x: number; y: number; w: number }
const drawn = new Set<string>()
const reduced = (): boolean => typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

function measure(mark: HTMLElement, host: HTMLElement): PenRect[] {
  const h = host.getBoundingClientRect()
  const r = document.createRange()
  r.selectNodeContents(mark)
  return [...r.getClientRects()].filter(c => c.width > 1).map(c => ({ x: c.left - h.left, y: c.bottom - h.top - 2, w: c.width }))
}

export default function PenQuote({ id, text, children }: { id: string; text: string; children: ReactNode }) {
  const ref = useRef<HTMLElement>(null)
  const [drawing, setDrawing] = useState(() => !drawn.has(id) && !reduced())
  const [rects, setRects] = useState<PenRect[]>([])
  useLayoutEffect(() => {
    drawn.add(id)
    const mark = ref.current
    const host = mark?.closest<HTMLElement>('.script-text') ?? null
    if (!drawing || !mark || !host || typeof document.createRange !== 'function') return
    const run = (): void => setRects(measure(mark, host))
    run()
    void document.fonts?.ready.then(run)
    const stop = window.setTimeout(() => setDrawing(false), 1800)
    return () => window.clearTimeout(stop)
  }, [id, drawing])
  const total = Math.min(720, Math.max(320, text.length * 18))
  const sum = rects.reduce((s, r) => s + r.w, 0) || 1
  const delays = rects.map((_, i) => rects.slice(0, i).reduce((acc, r) => acc + (total * r.w) / sum, 0))
  return (
    <>
      <mark ref={ref} className="script-quote" data-drawing={drawing && rects.length > 0 ? '' : undefined}>{children}</mark>
      {drawing && rects.map((r, i) => {
        const d = (total * r.w) / sum
        const delay = delays[i]
        const style = { left: r.x, top: r.y, width: r.w, '--d': `${d}ms`, '--delay': `${delay}ms` } as CSSProperties
        return <i key={i} className="pen-line" style={style} aria-hidden="true" onAnimationEnd={i === rects.length - 1 ? () => setDrawing(false) : undefined} />
      })}
    </>
  )
}
