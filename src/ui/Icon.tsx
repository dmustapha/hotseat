// File: src/ui/Icon.tsx
// Four small shapes so a mark's state is never carried by colour alone.
export type IconName = 'tick' | 'open' | 'alert' | 'dash' | 'lamp'

const PATHS: Record<IconName, string> = {
  tick: 'M4 12.5l5 5L20 6.5',
  open: 'M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17zM12 8v4.5l3 1.5',
  alert: 'M12 6v7M12 17.5v.5',
  dash: 'M6 12h12',
  lamp: 'M8 20h8M12 4a5 5 0 0 0-3 9v3h6v-3a5 5 0 0 0-3-9z',
}

export default function Icon({ name }: { name: IconName }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d={PATHS[name]} />
    </svg>
  )
}
