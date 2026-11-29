// File: src/ui/Nav.tsx
const LINKS: { route: string; href: string; label: string }[] = [
  { route: 'home', href: '#/', label: 'Home' },
  { route: 'rubric', href: '#/rubric', label: 'Rubric' },
  { route: 'viva', href: '#/viva', label: 'Viva' },
  { route: 'calibration', href: '#/calibration', label: 'Calibration' },
]

export default function Nav({ route }: { route: string }) {
  return (
    <nav aria-label="Main" className="nav">
      <ul>
        {LINKS.map(l => (
          <li key={l.route}>
            <a href={l.href} aria-current={route === l.route ? 'page' : undefined}>{l.label}</a>
          </li>
        ))}
      </ul>
    </nav>
  )
}
