// File: src/ui/EmptyState.tsx
import type { ReactNode } from 'react'

export default function EmptyState({ title, children, action }: { title: string; children: ReactNode; action?: ReactNode }) {
  return (
    <section className="empty card" aria-labelledby="empty-title">
      <h1 id="empty-title">{title}</h1>
      <p>{children}</p>
      {action}
    </section>
  )
}
