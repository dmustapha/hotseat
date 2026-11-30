// File: src/ui/LogoMark.tsx
// The Hot Seat mark: a chair in side view, its seat one thick red pen stroke. Stems take the text colour so it works on paper, night and the dark theme.
export default function LogoMark({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 64 64" aria-hidden="true" focusable="false">
      <g fill="none" stroke="currentColor" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round">
        <path d="M17 9V30" />
        <path d="M17 42V57" />
        <path d="M17 20H30" />
        <path d="M49 42V57" />
      </g>
      <path className="logo-seat" d="M11 36C22 32.5 38 39 56 34" fill="none" strokeWidth="9" strokeLinecap="round" />
    </svg>
  )
}
