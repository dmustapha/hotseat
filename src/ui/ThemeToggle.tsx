// File: src/ui/ThemeToggle.tsx
import { useState } from 'react'
import { chooseTheme, currentTheme } from './theme'

export default function ThemeToggle() {
  const [dark, setDark] = useState(() => currentTheme() === 'dark')
  const flip = () => {
    chooseTheme(dark ? 'paper' : 'dark')
    setDark(!dark)
  }
  return (
    <button className="quiet" role="switch" aria-checked={dark} onClick={flip} title="Switch between the paper script and a dark lamp look">
      Dark lamp look: {dark ? 'on' : 'off'}
    </button>
  )
}
